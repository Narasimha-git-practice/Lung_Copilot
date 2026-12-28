import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, closeDB } from '../src/config/db.js';
import User from '../src/models/User.js';

const TEST_EMAIL = `test_doctor_${Date.now()}@hospital.com`;
const TEST_ADMIN_EMAIL = `test_admin_${Date.now()}@hospital.com`;
const TEST_PASSWORD = 'SecurePassword123!';
let doctorToken = '';
let adminToken = '';

test.before(async () => {
  await connectDB();
  await User.deleteMany({ email: { $regex: /^test_(doctor|admin)_/ } });
});

test.after(async () => {
  await User.deleteMany({ email: { $regex: /^test_(doctor|admin)_/ } });
  await closeDB();
});

test('POST /api/v1/auth/register should fail with missing required fields', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'bad-email' });

  assert.equal(res.status, 400);
  assert.ok(res.body.error);
});

test('POST /api/v1/auth/register should fail with short password (< 6 chars)', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Test Doctor',
      email: TEST_EMAIL,
      password: '123',
    });

  assert.equal(res.status, 400);
  assert.match(res.body.error.message, /at least 6 characters/i);
});

test('POST /api/v1/auth/register should create doctor user and return JWT token', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Test Doctor',
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
      role: 'doctor',
      department: 'Pulmonology',
      licenseNumber: 'MD-99999',
    });

  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, TEST_EMAIL);
  assert.equal(res.body.user.role, 'doctor');
  assert.equal(res.body.user.password, undefined);

  doctorToken = res.body.token;
});

test('POST /api/v1/auth/register should reject duplicate email', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Duplicate Doctor',
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

  assert.equal(res.status, 400);
  assert.match(res.body.error.message, /already exists/i);
});

test('POST /api/v1/auth/login should fail with invalid password', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({
      email: TEST_EMAIL,
      password: 'WrongPassword!',
    });

  assert.equal(res.status, 401);
  assert.match(res.body.error.message, /invalid email or password/i);
});

test('POST /api/v1/auth/login should succeed with valid credentials', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

  assert.equal(res.status, 200);
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, TEST_EMAIL);
  assert.equal(res.body.user.password, undefined);
});

test('GET /api/v1/auth/me should return 401 without Bearer token', async () => {
  const res = await request(app).get('/api/v1/auth/me');
  assert.equal(res.status, 401);
});

test('GET /api/v1/auth/me should return user profile with valid Bearer token', async () => {
  const res = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 200);
  assert.ok(res.body.user);
  assert.equal(res.body.user.email, TEST_EMAIL);
  assert.equal(res.body.user.role, 'doctor');
  assert.equal(res.body.user.password, undefined);
});

test('GET /api/v1/auth/admin-only should deny access (403) to doctor role', async () => {
  const res = await request(app)
    .get('/api/v1/auth/admin-only')
    .set('Authorization', `Bearer ${doctorToken}`);

  assert.equal(res.status, 403);
  assert.match(res.body.error.message, /not authorized/i);
});

test('GET /api/v1/auth/admin-only should allow access (200) to admin role', async () => {
  // Register admin
  const regRes = await request(app)
    .post('/api/v1/auth/register')
    .send({
      name: 'Test Administrator',
      email: TEST_ADMIN_EMAIL,
      password: TEST_PASSWORD,
      role: 'admin',
    });

  assert.equal(regRes.status, 201);
  adminToken = regRes.body.token;

  // Access admin route
  const res = await request(app)
    .get('/api/v1/auth/admin-only')
    .set('Authorization', `Bearer ${adminToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.message, 'Admin access granted');
});
