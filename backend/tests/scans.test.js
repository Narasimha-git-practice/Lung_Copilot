/**
 * Stage 4 — Scan Management & GridFS Tests
 * ==========================================
 * Tests: auth guard, upload, list, get metadata, image streaming, delete.
 * Uses Node.js built-in test runner (node:test) — same pattern as auth.test.js.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, closeDB, getGridFSBucket } from '../src/config/db.js';
import Scan from '../src/models/Scan.js';

let doctorToken = '';
let testPatientId = '';
let createdScanId = null;

// ─── Helper: minimal 1×1 transparent PNG buffer ──────────────────────────────
function minimalPngBuffer() {
  return Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489' +
    '0000000a49444154789c6260000000020001e221bc330000000049454e44ae426082',
    'hex'
  );
}

// ─── Setup ────────────────────────────────────────────────────────────────────
test.before(async () => {
  await connectDB();

  const { ensureDefaultUsers } = await import('../src/controllers/authController.js');
  await ensureDefaultUsers();
  const { ensureDefaultPatients } = await import('../src/controllers/patientController.js');
  await ensureDefaultPatients();

  // Login as doctor
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'doctor@hospital.com', password: 'Doctor@123' });

  assert.equal(loginRes.status, 200, 'Doctor login should succeed');
  doctorToken = loginRes.body.token;
  assert.ok(doctorToken, 'Token should be present in login response');

  // Fetch a patient assigned/authorized to this doctor, or create one if DB was previously populated by another test suite
  const patientRes = await request(app)
    .get('/api/v1/patients')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(patientRes.status, 200);
  if (patientRes.body.patients.length > 0) {
    testPatientId = patientRes.body.patients[0]._id;
  } else {
    const createPatRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        patientId: `TEST-SCAN-PAT-${Date.now().toString().slice(-4)}`,
        name: 'Scan Suite Test Patient',
        age: 45,
        gender: 'Female',
      });
    assert.equal(createPatRes.status, 201);
    testPatientId = createPatRes.body.patient._id;
  }
});

// ─── Teardown ─────────────────────────────────────────────────────────────────
test.after(async () => {
  // Safety: remove any test scan leftover from a mid-test failure
  if (createdScanId) {
    const bucket = getGridFSBucket();
    const scan = await Scan.findById(createdScanId).lean();
    if (scan && bucket) {
      try { await bucket.delete(scan.fileId); } catch { /* ignore */ }
    }
    await Scan.findByIdAndDelete(createdScanId);
  }
  await closeDB();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

test('POST /api/v1/scans should reject request without auth token', async () => {
  const res = await request(app)
    .post('/api/v1/scans')
    .field('patientId', testPatientId);
  assert.equal(res.status, 401);
});

test('GET /api/v1/scans should reject request without auth token', async () => {
  const res = await request(app).get('/api/v1/scans');
  assert.equal(res.status, 401);
});

test('POST /api/v1/scans should return 400 when patientId is missing', async () => {
  const res = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${doctorToken}`)
    .attach('image', minimalPngBuffer(), { filename: 'test.png', contentType: 'image/png' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/v1/scans should reject non-image file type', async () => {
  const res = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${doctorToken}`)
    .field('patientId', testPatientId)
    .attach('image', Buffer.from('not an image'), {
      filename: 'evil.exe',
      contentType: 'application/octet-stream',
    });
  assert.equal(res.status, 400);
});

test('POST /api/v1/scans should upload PNG to GridFS and create Scan record', async () => {
  const res = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${doctorToken}`)
    .field('patientId', testPatientId)
    .field('clinicalNotes', 'Automated test scan upload')
    .attach('image', minimalPngBuffer(), { filename: 'xray-test.png', contentType: 'image/png' });

  assert.equal(res.status, 201);
  assert.ok(res.body.scan, 'Response should include scan object');
  assert.equal(res.body.scan.status, 'uploaded');
  assert.equal(res.body.scan.mimeType, 'image/png');
  assert.equal(res.body.scan.patientId, testPatientId);
  assert.ok(res.body.scan.fileId, 'fileId should be set (GridFS)');
  assert.ok(res.body.scan._id, 'Scan _id should exist');

  createdScanId = res.body.scan._id;
});

test('GET /api/v1/scans should return paginated scan list', async () => {
  const res = await request(app)
    .get('/api/v1/scans')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.scans));
  assert.ok(typeof res.body.total === 'number');
  assert.ok(typeof res.body.pages === 'number');
});

test('GET /api/v1/scans?patientId filters by patient', async () => {
  const res = await request(app)
    .get(`/api/v1/scans?patientId=${testPatientId}`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.scans), 'scans should be an array');
  // All returned scans should belong to the requested patient
  for (const s of res.body.scans) {
    const pid = s.patientId?._id ?? s.patientId;
    if (pid) assert.equal(pid, testPatientId);
  }
});

test('GET /api/v1/scans/:id should return scan metadata with virtual imageUrl', async () => {
  assert.ok(createdScanId, 'Scan must have been created in previous test');
  const res = await request(app)
    .get(`/api/v1/scans/${createdScanId}`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.scan._id, createdScanId);
  assert.equal(res.body.scan.imageUrl, `/api/v1/scans/${createdScanId}/image`);
  assert.equal(res.body.scan.heatmapUrl, null);
});

test('GET /api/v1/scans/:id/image should stream PNG from GridFS', async () => {
  assert.ok(createdScanId, 'Scan must have been created in previous test');
  const res = await request(app)
    .get(`/api/v1/scans/${createdScanId}/image`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.ok(
    res.headers['content-type']?.includes('image/png'),
    `Expected image/png, got: ${res.headers['content-type']}`
  );
});

test('GET /api/v1/scans/000000000000000000000000 should return 404', async () => {
  const res = await request(app)
    .get('/api/v1/scans/000000000000000000000000')
    .set('Authorization', `Bearer ${doctorToken}`);
  assert.equal(res.status, 404);
});

test('DELETE /api/v1/scans/:id should delete scan and GridFS files', async () => {
  assert.ok(createdScanId, 'Scan must have been created in previous test');

  const delRes = await request(app)
    .delete(`/api/v1/scans/${createdScanId}`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(delRes.status, 200);
  assert.ok(delRes.body.message?.toLowerCase().includes('deleted'));

  // Verify record is gone
  const verifyRes = await request(app)
    .get(`/api/v1/scans/${createdScanId}`)
    .set('Authorization', `Bearer ${doctorToken}`);
  assert.equal(verifyRes.status, 404);

  createdScanId = null; // prevent double-cleanup in test.after
});
