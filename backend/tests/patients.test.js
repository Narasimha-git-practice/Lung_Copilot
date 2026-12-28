import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, closeDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Patient from '../src/models/Patient.js';

let doctorToken = '';
let testPatientId = '';
const TEST_DOCTOR_EMAIL = `patient_test_doctor_${Date.now()}@hospital.com`;

test.before(async () => {
  await connectDB();
  // Create test doctor for auth token
  const user = await User.create({
    name: 'Dr. Test Pulmonologist',
    email: TEST_DOCTOR_EMAIL,
    password: 'Password123!',
    role: 'doctor',
    department: 'Pulmonology',
  });

  // Login to get token
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: TEST_DOCTOR_EMAIL, password: 'Password123!' });

  doctorToken = loginRes.body.token;
});

test.after(async () => {
  await User.deleteMany({ email: TEST_DOCTOR_EMAIL });
  await Patient.deleteMany({ patientId: /^TEST-PAT-/ });
  await closeDB();
});

test('GET /api/v1/patients should return 401 when unauthenticated', async () => {
  const res = await request(app).get('/api/v1/patients');
  assert.equal(res.status, 401);
});

test('POST /api/v1/patients should fail when required fields are missing', async () => {
  const res = await request(app)
    .post('/api/v1/patients')
    .set('Authorization', `Bearer ${doctorToken}`)
    .send({ age: 45 }); // missing name and gender

  assert.equal(res.status, 400);
  assert.ok(res.body.error);
});

test('POST /api/v1/patients should create a new patient record', async () => {
  const res = await request(app)
    .post('/api/v1/patients')
    .set('Authorization', `Bearer ${doctorToken}`)
    .send({
      patientId: 'TEST-PAT-001',
      name: 'Arthur Pendelton',
      age: 63,
      gender: 'Male',
      contact: { phone: '+1 555-0192', email: 'arthur@example.com' },
      symptoms: ['Persistent Hemoptysis', 'Chronic Dyspnea'],
      medicalHistory: ['COPD', 'Hypertension'],
      smokingStatus: 'Former',
      status: 'Admitted',
      notes: 'Admitted for comprehensive diagnostic chest evaluation.',
    });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.patient.patientId, 'TEST-PAT-001');
  assert.equal(res.body.patient.name, 'Arthur Pendelton');
  assert.equal(res.body.patient.age, 63);
  assert.equal(res.body.patient.gender, 'Male');
  assert.equal(res.body.patient.status, 'Admitted');

  testPatientId = res.body.patient._id;
});

test('POST /api/v1/patients should reject duplicate patient ID', async () => {
  const res = await request(app)
    .post('/api/v1/patients')
    .set('Authorization', `Bearer ${doctorToken}`)
    .send({
      patientId: 'TEST-PAT-001',
      name: 'Another Arthur',
      age: 50,
      gender: 'Male',
    });

  assert.equal(res.status, 400);
  assert.match(res.body.error.message, /already exists/i);
});

test('GET /api/v1/patients should return paginated patient list', async () => {
  const res = await request(app)
    .get('/api/v1/patients?limit=5')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(Array.isArray(res.body.patients));
  assert.ok(res.body.total >= 1);
  assert.ok(res.body.page === 1);
});

test('GET /api/v1/patients/search should find patient by name or ID query', async () => {
  const res = await request(app)
    .get('/api/v1/patients/search?q=Arthur')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.results.length >= 1);
  assert.equal(res.body.results[0].patientId, 'TEST-PAT-001');
});

test('GET /api/v1/patients/:id should return single patient details', async () => {
  const res = await request(app)
    .get(`/api/v1/patients/${testPatientId}`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.patient.name, 'Arthur Pendelton');
  assert.equal(res.body.patient.patientId, 'TEST-PAT-001');
});

test('GET /api/v1/patients/:id should also lookup by patientId code', async () => {
  const res = await request(app)
    .get('/api/v1/patients/TEST-PAT-001')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.patient.name, 'Arthur Pendelton');
});

test('GET /api/v1/patients/nonexistent should return 404', async () => {
  const res = await request(app)
    .get('/api/v1/patients/NON-EXISTENT-ID-999')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 404);
  assert.ok(res.body.error);
});

test('PUT /api/v1/patients/:id should update patient fields', async () => {
  const res = await request(app)
    .put(`/api/v1/patients/${testPatientId}`)
    .set('Authorization', `Bearer ${doctorToken}`)
    .send({
      status: 'Discharged',
      notes: 'Patient responded well to initial antibiotics. Follow up in 2 weeks.',
    });

  assert.equal(res.status, 200);
  assert.equal(res.body.patient.status, 'Discharged');
  assert.match(res.body.patient.notes, /responded well/i);
});

test('DELETE /api/v1/patients/:id should delete patient record', async () => {
  const res = await request(app)
    .delete(`/api/v1/patients/${testPatientId}`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);

  // Verify deletion
  const verifyRes = await request(app)
    .get(`/api/v1/patients/${testPatientId}`)
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(verifyRes.status, 404);
});
