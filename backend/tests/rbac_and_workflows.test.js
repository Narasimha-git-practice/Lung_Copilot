import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import config from '../src/config/index.js';
import { connectDB, closeDB, getGridFSBucket } from '../src/config/db.js';
import User from '../src/models/User.js';
import Patient from '../src/models/Patient.js';
import Scan from '../src/models/Scan.js';
import Report from '../src/models/Report.js';
import ExaminationRequest from '../src/models/ExaminationRequest.js';
import AppSettings from '../src/models/AppSettings.js';

function minimalPngBuffer() {
  return Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489' +
      '0000000a49444154789c6260000000020001e221bc330000000049454e44ae426082',
    'hex'
  );
}

const prefix = `rbac_${Date.now()}`;
let docAToken = '';
let docBToken = '';
let pat1Token = '';
let pat2Token = '';
let adminToken = '';

let docA = null;
let docB = null;
let pat1User = null;
let pat2User = null;
let pat1ProfileId = '';
let pat2ProfileId = '';

let pat1PrivateScanId = '';
let pat1ConsultScanId = '';
let pat2ScanId = '';
let acceptedRequestId = '';
let rejectedRequestId = '';
let hiddenReportId = '';

test.before(async () => {
  await connectDB();

  const registerUser = async (payload) => {
    const res = await request(app).post('/api/v1/auth/register').send(payload);
    assert.equal(res.status, 201, `Failed to register ${payload.email}: ${JSON.stringify(res.body)}`);
    return res.body;
  };

  const dA = await registerUser({
    name: 'Dr. Alpha Physician',
    email: `${prefix}_doca@hospital.com`,
    password: 'Password123!',
    role: 'doctor',
    department: 'Pulmonology',
  });
  docAToken = dA.token;
  docA = dA.user;

  const dB = await registerUser({
    name: 'Dr. Beta Physician',
    email: `${prefix}_docb@hospital.com`,
    password: 'Password123!',
    role: 'doctor',
    department: 'Pulmonology',
  });
  docBToken = dB.token;
  docB = dB.user;

  const p1 = await registerUser({
    name: 'Shared Name Patient',
    email: `${prefix}_pat1@example.com`,
    password: 'Password123!',
    role: 'patient',
    gender: 'Male',
  });
  pat1Token = p1.token;
  pat1User = p1.user;
  pat1ProfileId = p1.user.patientProfileId;

  const p2 = await registerUser({
    name: 'Shared Name Patient',
    email: `${prefix}_pat2@example.com`,
    password: 'Password123!',
    role: 'patient',
    gender: 'Female',
  });
  pat2Token = p2.token;
  pat2User = p2.user;
  pat2ProfileId = p2.user.patientProfileId;

  const adm = await registerUser({
    name: 'Audit Admin',
    email: `${prefix}_admin@hospital.com`,
    password: 'Password123!',
    role: 'admin',
  });
  adminToken = adm.token;
});

test.after(async () => {
  const bucket = getGridFSBucket();
  const scanIds = [pat1PrivateScanId, pat1ConsultScanId, pat2ScanId].filter(Boolean);
  for (const sid of scanIds) {
    const scan = await Scan.findById(sid).lean();
    if (scan && bucket && scan.fileId) {
      try {
        await bucket.delete(scan.fileId);
      } catch {
        // ignore
      }
    }
    await Scan.findByIdAndDelete(sid);
  }
  await Report.deleteMany({ patient: { $in: [pat1ProfileId, pat2ProfileId] } });
  await ExaminationRequest.deleteMany({ patient: { $in: [pat1User._id, pat2User._id] } });
  await Patient.deleteMany({ _id: { $in: [pat1ProfileId, pat2ProfileId] } });
  await User.deleteMany({ email: { $regex: `^${prefix}_` } });
  await closeDB();
});

test('IDENTITY: Registered patients get distinct canonical Patient._id values even with identical names', () => {
  assert.ok(pat1ProfileId);
  assert.ok(pat2ProfileId);
  assert.notEqual(pat1ProfileId.toString(), pat2ProfileId.toString());
});

test('SECURITY: Expired JWT token returns 401 on protected endpoint', async () => {
  const expired = jwt.sign({ id: docA._id, email: docA.email, role: 'doctor' }, config.jwtSecret, {
    expiresIn: -10,
  });
  const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${expired}`);
  assert.equal(res.status, 401);
});

test('UPLOAD VALIDATION: Rejects non-PNG bytes spoofed as image/png', async () => {
  const res = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat1Token}`)
    .attach('image', Buffer.from('NOT_A_REAL_PNG_PAYLOAD'), {
      filename: 'spoof.png',
      contentType: 'image/png',
    });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'INVALID_IMAGE_FILE');
});

test('PATIENT STANDALONE UPLOAD: Patient uploads private X-ray without a doctor and Doctor A cannot see it', async () => {
  const res = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat1Token}`)
    .field('clinicalNotes', 'Standalone private baseline radiograph')
    .attach('image', minimalPngBuffer(), { filename: 'private-baseline.png', contentType: 'image/png' });

  assert.equal(res.status, 201);
  assert.equal(res.body.scan.visibility, 'private');
  pat1PrivateScanId = res.body.scan._id;

  // Unrelated Doctor A has no relationship and scan is private -> 403
  const docRead = await request(app)
    .get(`/api/v1/scans/${pat1PrivateScanId}`)
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(docRead.status, 403);
});

test('CONSULTATION WORKFLOW: Request -> Accept -> Duplicate Blocked -> Attach & Upload -> Rejection Path', async () => {
  // Patient 1 sends request to Doctor A
  const reqRes = await request(app)
    .post('/api/v1/examination-requests')
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({
      doctorId: docA._id,
      reason: 'Evaluating persistent dry cough for chest X-ray review.',
    });
  assert.equal(reqRes.status, 201);
  acceptedRequestId = reqRes.body.request._id;

  // Duplicate active request is rejected (409)
  const dupRes = await request(app)
    .post('/api/v1/examination-requests')
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({
      doctorId: docA._id,
      reason: 'Duplicate request attempt to the same physician.',
    });
  assert.equal(dupRes.status, 409);

  // Doctor B cannot respond to Doctor A's request (403)
  const wrongDocRespond = await request(app)
    .patch(`/api/v1/examination-requests/${acceptedRequestId}/respond`)
    .set('Authorization', `Bearer ${docBToken}`)
    .send({ action: 'accept' });
  assert.equal(wrongDocRespond.status, 403);

  // Doctor A accepts Patient 1's request
  const accRes = await request(app)
    .patch(`/api/v1/examination-requests/${acceptedRequestId}/respond`)
    .set('Authorization', `Bearer ${docAToken}`)
    .send({ action: 'accept', doctorNotes: 'Accepted for review.' });
  assert.equal(accRes.status, 200);
  assert.equal(accRes.body.request.status, 'ACCEPTED');

  // Patient 1 attaches their standalone scan to the accepted consultation
  const attachRes = await request(app)
    .patch(`/api/v1/examination-requests/${acceptedRequestId}/attach-scan`)
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({ scanId: pat1PrivateScanId });
  assert.equal(attachRes.status, 200);
  assert.equal(attachRes.body.scan.visibility, 'shared_with_doctor');

  // Patient 1 also uploads a new scan directly for this accepted consultation
  const uploadConsultRes = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat1Token}`)
    .field('requestId', acceptedRequestId)
    .field('clinicalNotes', 'Consultation chest X-ray')
    .attach('image', minimalPngBuffer(), { filename: 'consult.png', contentType: 'image/png' });
  assert.equal(uploadConsultRes.status, 201);
  assert.equal(uploadConsultRes.body.scan.visibility, 'shared_with_doctor');
  pat1ConsultScanId = uploadConsultRes.body.scan._id;

  // Now Doctor A CAN read metadata and binary image for Patient 1's shared scan
  const docRead = await request(app)
    .get(`/api/v1/scans/${pat1ConsultScanId}`)
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(docRead.status, 200);

  const docImg = await request(app)
    .get(`/api/v1/scans/${pat1ConsultScanId}/image`)
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(docImg.status, 200);

  // Patient 2 submits request to Doctor B, who REJECTS it
  const pat2Upload = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat2Token}`)
    .attach('image', minimalPngBuffer(), { filename: 'pat2.png', contentType: 'image/png' });
  assert.equal(pat2Upload.status, 201);
  pat2ScanId = pat2Upload.body.scan._id;

  const rejCreate = await request(app)
    .post('/api/v1/examination-requests')
    .set('Authorization', `Bearer ${pat2Token}`)
    .send({
      doctorId: docB._id,
      reason: 'Requesting chest evaluation from Doctor Beta.',
    });
  assert.equal(rejCreate.status, 201);
  rejectedRequestId = rejCreate.body.request._id;

  const rejRes = await request(app)
    .patch(`/api/v1/examination-requests/${rejectedRequestId}/respond`)
    .set('Authorization', `Bearer ${docBToken}`)
    .send({ action: 'reject', doctorNotes: 'Please select pulmonology clinic.' });
  assert.equal(rejRes.status, 200);
  assert.equal(rejRes.body.request.status, 'REJECTED');

  // Uploading with a REJECTED requestId must fail (409)
  const badUpload = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat2Token}`)
    .field('requestId', rejectedRequestId)
    .attach('image', minimalPngBuffer(), { filename: 'blocked.png', contentType: 'image/png' });
  assert.equal(badUpload.status, 409);
});

test('RBAC CROSS-TENANT ISOLATION: Patient & Doctor boundaries strictly enforced', async () => {
  // Doctor A cannot access Patient 2's chart or scan (403)
  const docAPat2 = await request(app)
    .get(`/api/v1/patients/${pat2ProfileId}`)
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(docAPat2.status, 403);

  const docAPat2Scan = await request(app)
    .get(`/api/v1/scans/${pat2ScanId}`)
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(docAPat2Scan.status, 403);

  // Patient 1 cannot access Patient 2's scan, binary image, or request
  const pat1ReadsPat2Scan = await request(app)
    .get(`/api/v1/scans/${pat2ScanId}/image`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(pat1ReadsPat2Scan.status, 403);

  const pat1ReadsPat2Req = await request(app)
    .get(`/api/v1/examination-requests/${rejectedRequestId}`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(pat1ReadsPat2Req.status, 403);

  // Invalid scan ID (e.g. /scans/new treated as ID) safely returns 400 (never 500)
  const invalidId = await request(app)
    .get('/api/v1/scans/new')
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(invalidId.status, 400);
});

test('REPORTS & RELEASE WORKFLOW: Draft -> Mismatched Scan Blocked -> Finalize Hidden -> Explicit Release', async () => {
  // Mismatched scan (Patient 2 scan under Patient 1 report) returns 400
  const mismatch = await request(app)
    .post('/api/v1/reports')
    .set('Authorization', `Bearer ${docAToken}`)
    .send({
      patientId: pat1ProfileId,
      scanId: pat2ScanId,
      clinicalFindings: 'Test',
      impression: 'Test',
    });
  assert.equal(mismatch.status, 400);

  // Admin is read-only oversight — cannot author reports (403)
  const adminAuthor = await request(app)
    .post('/api/v1/reports')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      patientId: pat1ProfileId,
      clinicalFindings: 'Admin attempt',
      impression: 'Admin attempt',
    });
  assert.equal(adminAuthor.status, 403);

  // Doctor A creates DRAFT report for Patient 1
  const draftRes = await request(app)
    .post('/api/v1/reports')
    .set('Authorization', `Bearer ${docAToken}`)
    .send({
      patientId: pat1ProfileId,
      scanId: pat1ConsultScanId,
      clinicalFindings: 'Clear lung fields, normal cardiomediastinal contour.',
      impression: 'No acute cardiopulmonary process.',
      status: 'DRAFT',
    });
  assert.equal(draftRes.status, 201);
  assert.equal(draftRes.body.report.patientCanView, false);
  hiddenReportId = draftRes.body.report._id;

  // Doctor A finalizes report WHILE KEEPING IT PRIVATE (patientCanView: false)
  const finHidden = await request(app)
    .patch(`/api/v1/reports/${hiddenReportId}/finalize`)
    .set('Authorization', `Bearer ${docAToken}`)
    .send({ patientCanView: false });
  assert.equal(finHidden.status, 200);
  assert.equal(finHidden.body.report.status, 'FINALIZED');
  assert.equal(finHidden.body.report.patientCanView, false);

  // Duplicate finalization blocked (409)
  const dupFin = await request(app)
    .patch(`/api/v1/reports/${hiddenReportId}/finalize`)
    .set('Authorization', `Bearer ${docAToken}`)
    .send({ patientCanView: true });
  assert.equal(dupFin.status, 409);

  // Patient 1 CANNOT view the hidden finalized report yet
  const patHiddenDetail = await request(app)
    .get(`/api/v1/reports/${hiddenReportId}`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(patHiddenDetail.status, 403);

  const patHiddenList = await request(app)
    .get('/api/v1/reports')
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(patHiddenList.status, 200);
  assert.equal(patHiddenList.body.reports.some((r) => r._id === hiddenReportId), false);

  // Doctor A explicitly releases report to Patient 1
  const relRes = await request(app)
    .patch(`/api/v1/reports/${hiddenReportId}/release`)
    .set('Authorization', `Bearer ${docAToken}`);
  assert.equal(relRes.status, 200);
  assert.equal(relRes.body.report.patientCanView, true);

  // Patient 1 can now read their released report, but Patient 2 still cannot
  const pat1Visible = await request(app)
    .get(`/api/v1/reports/${hiddenReportId}`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(pat1Visible.status, 200);

  const pat2Blocked = await request(app)
    .get(`/api/v1/reports/${hiddenReportId}`)
    .set('Authorization', `Bearer ${pat2Token}`);
  assert.equal(pat2Blocked.status, 403);
});

test('ADMIN SETTINGS & IDENTITY AUDIT: Settings persist and dry-run audit responds', async () => {
  const prevSettings = await AppSettings.findOne({ key: 'global' }).lean();

  const upd = await request(app)
    .put('/api/v1/admin/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      facilityName: 'Test Thoracic Clinic',
      allowPatientSelfRegistration: true,
    });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.settings.facilityName, 'Test Thoracic Clinic');

  const getRes = await request(app)
    .get('/api/v1/admin/settings')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.settings.facilityName, 'Test Thoracic Clinic');

  const auditRes = await request(app)
    .get('/api/v1/admin/identity-audit')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(auditRes.status, 200);
  assert.equal(auditRes.body.dryRun, true);
  assert.ok(typeof auditRes.body.checkedUsers === 'number');

  // Admin cannot delete clinical scans (read-only oversight)
  const adminDelete = await request(app)
    .delete(`/api/v1/scans/${pat1ConsultScanId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminDelete.status, 403);

  // Restore original settings if any existed
  if (prevSettings) {
    await AppSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: { facilityName: prevSettings.facilityName } }
    );
  }
});
