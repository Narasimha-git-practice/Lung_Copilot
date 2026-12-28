import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, closeDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Patient from '../src/models/Patient.js';
import ExaminationRequest from '../src/models/ExaminationRequest.js';
import Report from '../src/models/Report.js';

let patientToken = null;
let doctorToken = null;
let adminToken = null;
let patientUser = null;
let doctorUser = null;
let testRequestId = null;

test('SETUP: Connect to MongoDB and create test users', async () => {
  await connectDB();

  // Clean up any previous test accounts
  await User.deleteMany({
    email: { $in: ['test.doc.workflow@hospital.com', 'test.patient.workflow@hospital.com'] },
  });

  // Register doctor
  const docReg = await request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Dr. Workflow Doctor, MD',
      email: 'test.doc.workflow@hospital.com',
      password: 'Doctor@123',
      role: 'doctor',
      department: 'Pulmonology',
    });
  assert.equal(docReg.status, 201);
  doctorToken = docReg.body.token;
  doctorUser = docReg.body.user;

  // Register patient
  const pReg = await request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Workflow Patient',
      email: 'test.patient.workflow@hospital.com',
      password: 'Patient@123',
      role: 'patient',
      phone: '+1 (555) 999-0001',
      gender: 'Male',
    });
  assert.equal(pReg.status, 201);
  patientToken = pReg.body.token;
  patientUser = pReg.body.user;

  // Login admin (seeded user)
  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@hospital.com', password: 'Admin@123' });
  if (adminLogin.status === 200) {
    adminToken = adminLogin.body.token;
  }
});

test('WORKFLOW 1: Patient submits examination request to doctor', async () => {
  // Clean up any pending request first
  await ExaminationRequest.deleteMany({
    patient: patientUser._id || patientUser.id,
    doctor: doctorUser._id,
  });

  const res = await request(app)
    .post('/api/v1/examination-requests')
    .set('Authorization', `Bearer ${patientToken}`)
    .send({
      doctorId: doctorUser._id.toString(),
      reason: 'Persistent chest discomfort and cough for three weeks, seeking radiograph review.',
    });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.request.status, 'PENDING');
  testRequestId = res.body.request._id;
});

test('WORKFLOW 2: Doctor lists pending examination requests', async () => {
  const res = await request(app)
    .get('/api/v1/examination-requests?status=PENDING')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(Array.isArray(res.body.requests));
  const found = res.body.requests.find((r) => r._id.toString() === testRequestId.toString());
  assert.ok(found);
  assert.equal(found.status, 'PENDING');
});

test('WORKFLOW 3: Doctor responds and accepts examination request', async () => {
  const res = await request(app)
    .patch(`/api/v1/examination-requests/${testRequestId}/respond`)
    .set('Authorization', `Bearer ${doctorToken}`)
    .send({
      action: 'accept',
      doctorNotes: 'Request accepted. Please proceed with standard upright PA radiograph.',
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.request.status, 'ACCEPTED');
  assert.match(res.body.request.doctorNotes, /upright PA radiograph/i);
});

test('WORKFLOW 4: Doctor marks accepted examination as complete', async () => {
  const res = await request(app)
    .patch(`/api/v1/examination-requests/${testRequestId}/complete`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.request.status, 'COMPLETED');
});

test('PERMISSIONS: Patient CANNOT generate or finalize reports (RBAC enforced)', async () => {
  const res = await request(app)
    .post('/api/v1/reports')
    .set('Authorization', `Bearer ${patientToken}`)
    .send({
      patientId: '6af4a022ff5b65660e0976b0',
      clinicalFindings: 'Fake findings',
      impression: 'Fake impression',
    });

  assert.equal(res.status, 403);
  assert.match(res.body.error.message, /not authorized/i);
});

test('ADMIN: Admin can access dashboard and manage doctors', async () => {
  if (!adminToken) return; // skip if admin account not in local db

  const res = await request(app)
    .get('/api/v1/admin/dashboard')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.stats);
  assert.ok(typeof res.body.stats.totalDoctors === 'number');
});

after(async () => {
  await closeDB();
});
