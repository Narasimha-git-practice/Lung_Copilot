import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';

test('GET / should return 200 and service metadata', async () => {
  const res = await request(app).get('/');
  assert.equal(res.status, 200);
  assert.ok(res.body.service);
  assert.equal(res.body.health, '/api/health');
});

test('GET /api/health should return 200 and health indicators', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.ok(['healthy', 'degraded'].includes(res.body.status));
  assert.equal(res.body.service, 'lung-diagnostic-copilot-backend');
  assert.ok(['connected', 'disconnected'].includes(res.body.database));
  assert.ok(['ready', 'unavailable'].includes(res.body.gridfs));
});

test('GET /health should also return 200', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.service, 'lung-diagnostic-copilot-backend');
});

test('GET /api/v1/predictions should return not_configured status', async () => {
  const res = await request(app).get('/api/v1/predictions');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'not_configured');
});

test('GET /api/v1/vqa should return not_configured status', async () => {
  const res = await request(app).get('/api/v1/vqa');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'not_configured');
});

test('GET /api/v1/scans should return 401 (auth-protected, Stage 4 implemented)', async () => {
  const res = await request(app).get('/api/v1/scans');
  assert.equal(res.status, 401);
});

test('GET /unknown-route should return 404 with structured error', async () => {
  const res = await request(app).get('/unknown-route');
  assert.equal(res.status, 404);
  assert.ok(res.body.error);
  assert.equal(res.body.error.status, 404);
});
