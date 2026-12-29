import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import request from 'supertest';
import axios from '../../frontend/node_modules/axios/index.js';
import app from '../src/app.js';
import config from '../src/config/index.js';
import { connectDB, closeDB, getGridFSBucket } from '../src/config/db.js';
import User from '../src/models/User.js';
import Patient from '../src/models/Patient.js';
import Scan from '../src/models/Scan.js';
import Report from '../src/models/Report.js';
import ExaminationRequest from '../src/models/ExaminationRequest.js';

// Distinct valid 1x1 PNG binaries (source X-ray vs Grad-CAM overlays)
function sampleXrayPng() {
  return Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489' +
      '0000000a49444154789c6260000000020001e221bc330000000049454e44ae426082',
    'hex'
  );
}

function sampleHeatmapPng(seedByte = 0x03) {
  // Valid 1x1 PNG (checksum differs by pixel/IDAT or keep valid PNG header + distinct chunk/trailing safe copy)
  // Using a valid 1x1 red/green-ish PNG or embedding custom tEXt chunk after IHDR keeps CRC & PNG decoder valid.
  const base = Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de' +
      '0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082',
    'hex'
  );
  // Distinct non-critical padding isn't needed for equality checks; we can append a valid CRC-less? Better: use two valid minimal PNGs!
  if (seedByte === 1) return base;
  return Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de' +
      '0000000c4944415408d76360f8cf000002fe01fe67238a5e0000000049454e44ae426082',
    'hex'
  );
}

function validFourLabelPayload({
  modelVersion = 'DenseNet121-V4-CPU-Head',
  provider = 'pytorch',
} = {}) {
  return {
    modelVersion,
    provider,
    conditions: [
      { name: 'Infiltration', confidence: 0.42, threshold: 0.3151, predictedPositive: true },
      { name: 'Effusion', confidence: 0.18, threshold: 0.35, predictedPositive: false },
      { name: 'Atelectasis', confidence: 0.61, threshold: 0.4, predictedPositive: true },
      { name: 'Nodule', confidence: 0.11, threshold: 0.25, predictedPositive: false },
    ],
  };
}

const prefix = `ai_int_${Date.now()}`;
const originalAiConfig = { ...config.aiServices };

let providerServer = null;
let providerBaseUrl = '';
let predictHandler = null;
let gradcamHandler = null;
let predictHits = 0;
let gradcamHits = 0;
let lastPredictPayload = null;
let lastGradcamPayload = null;

let pat1Token = '';
let pat2Token = '';
let doc1Token = '';
let doc2Token = '';
let pat1User = null;
let pat2User = null;
let pat1ProfileId = '';
let pat2ProfileId = '';
let pat1ScanId = '';
let pat2ScanId = '';
const extraScanIds = [];

test.before(async () => {
  await connectDB();

  // Spin up isolated synthetic HTTP ML provider server on 127.0.0.1 ephemeral port
  const providerApp = express();
  const uploadMem = multer({ storage: multer.memoryStorage() });

  providerApp.get('/health', (_req, res) => res.json({ status: 'ok' }));
  providerApp.get('/model-info', (_req, res) =>
    res.json({ modelVersion: 'DenseNet121-V4-CPU-Head', classes: ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule'] })
  );

  providerApp.post('/predict', uploadMem.single('file'), async (req, res) => {
    predictHits += 1;
    lastPredictPayload = {
      scanId: req.body?.scanId,
      buffer: req.file?.buffer ? Buffer.from(req.file.buffer) : null,
      mimetype: req.file?.mimetype,
      originalname: req.file?.originalname,
    };
    if (predictHandler) {
      await predictHandler(req, res);
      return;
    }
    res.json(validFourLabelPayload());
  });

  providerApp.post('/gradcam', uploadMem.single('file'), async (req, res) => {
    gradcamHits += 1;
    lastGradcamPayload = {
      scanId: req.body?.scanId,
      targetClass: req.body?.targetClass,
      buffer: req.file?.buffer ? Buffer.from(req.file.buffer) : null,
      mimetype: req.file?.mimetype,
      originalname: req.file?.originalname,
    };
    if (gradcamHandler) {
      await gradcamHandler(req, res);
      return;
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('x-model-version', 'DenseNet121-V4-CPU-Head');
    res.setHeader('x-gradcam-layer', 'features.denseblock4');
    res.setHeader('x-scan-id', String(req.body?.scanId || ''));
    res.setHeader('x-target-class', String(req.body?.targetClass || ''));
    res.send(sampleHeatmapPng(1));
  });

  await new Promise((resolve) => {
    providerServer = providerApp.listen(0, '127.0.0.1', () => {
      const addr = providerServer.address();
      providerBaseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const reg = async (payload) => {
    const r = await request(app).post('/api/v1/auth/register').send(payload);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };

  const d1 = await reg({
    name: 'Dr. AI Tester One',
    email: `${prefix}_doc1@hospital.com`,
    password: 'Password123!',
    role: 'doctor',
    department: 'Pulmonology',
  });
  doc1Token = d1.token;

  const d2 = await reg({
    name: 'Dr. AI Tester Two',
    email: `${prefix}_doc2@hospital.com`,
    password: 'Password123!',
    role: 'doctor',
    department: 'Pulmonology',
  });
  doc2Token = d2.token;

  const p1 = await reg({
    name: 'AI Self Patient One',
    email: `${prefix}_pat1@example.com`,
    password: 'Password123!',
    role: 'patient',
    gender: 'Female',
  });
  pat1Token = p1.token;
  pat1User = p1.user;
  pat1ProfileId = p1.user.patientProfileId;

  const p2 = await reg({
    name: 'AI Self Patient Two',
    email: `${prefix}_pat2@example.com`,
    password: 'Password123!',
    role: 'patient',
    gender: 'Male',
  });
  pat2Token = p2.token;
  pat2User = p2.user;
  pat2ProfileId = p2.user.patientProfileId;

  // Create shared request between doc1 and pat1 so doc1 is authorized for pat1
  const reqRes = await request(app)
    .post('/api/v1/examination-requests')
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({ doctorId: d1.user._id, reason: 'Persistent cough requiring radiological screening.' });
  assert.equal(reqRes.status, 201);
  const accRes = await request(app)
    .patch(`/api/v1/examination-requests/${reqRes.body.request._id}/respond`)
    .set('Authorization', `Bearer ${doc1Token}`)
    .send({ action: 'accept', doctorNotes: 'Approved for X-ray review.' });
  assert.equal(accRes.status, 200);

  // Patient 1 uploads a study shared with doc1
  const s1 = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat1Token}`)
    .field('requestId', reqRes.body.request._id)
    .field('clinicalNotes', 'Patient 1 study')
    .attach('image', sampleXrayPng(), { filename: 'pat1-xray.png', contentType: 'image/png' });
  assert.equal(s1.status, 201);
  pat1ScanId = s1.body.scan._id;

  // Patient 2 uploads a private study
  const s2 = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat2Token}`)
    .field('clinicalNotes', 'Patient 2 private study')
    .attach('image', sampleXrayPng(), { filename: 'pat2-xray.png', contentType: 'image/png' });
  assert.equal(s2.status, 201);
  pat2ScanId = s2.body.scan._id;
});

test.after(async () => {
  Object.assign(config.aiServices, originalAiConfig);
  if (providerServer) {
    await new Promise((resolve) => providerServer.close(resolve));
  }

  const bucket = getGridFSBucket();
  for (const sid of [pat1ScanId, pat2ScanId, ...extraScanIds].filter(Boolean)) {
    const sc = await Scan.findById(sid).lean();
    if (sc && bucket) {
      for (const fid of [sc.fileId, sc.heatmapFileId, ...(sc.heatmaps || []).map((h) => h.fileId)].filter(Boolean)) {
        try {
          await bucket.delete(fid);
        } catch {
          // ignore
        }
      }
    }
    await Scan.findByIdAndDelete(sid);
  }

  const profileDeletes = [pat1ProfileId, pat2ProfileId].filter(Boolean);
  const userDeletes = [pat1User?._id, pat2User?._id].filter(Boolean);
  if (profileDeletes.length > 0) {
    await Report.deleteMany({ patient: { $in: profileDeletes } });
    await Patient.deleteMany({ _id: { $in: profileDeletes } });
  }
  if (userDeletes.length > 0) {
    await ExaminationRequest.deleteMany({ patient: { $in: userDeletes } });
  }
  await User.deleteMany({ email: { $regex: `^${prefix}_` } });
  await closeDB();
});

test('PROVIDER CONFIG & GRADCAM INDEPENDENCE: Grad-CAM remains not_configured when only DenseNet URL exists', async () => {
  config.aiServices.densenetUrl = '';
  config.aiServices.gradcamUrl = '';
  config.aiServices.vqaUrl = '';

  const unconf = await request(app)
    .get('/api/v1/predictions/status')
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(unconf.status, 200);
  assert.equal(unconf.body.densenetConfigured, false);
  assert.equal(unconf.body.gradcamConfigured, false);
  assert.equal(unconf.body.densenetStatus, 'not_configured');
  assert.equal(unconf.body.gradcamStatus, 'not_configured');

  // Enable ONLY DenseNet
  config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
  const denseOnly = await request(app)
    .get('/api/v1/predictions/status')
    .set('Authorization', `Bearer ${doc1Token}`);
  assert.equal(denseOnly.status, 200);
  assert.equal(denseOnly.body.densenetConfigured, true);
  assert.equal(denseOnly.body.densenetStatus, 'configured');
  assert.equal(denseOnly.body.gradcamConfigured, false);
  assert.equal(denseOnly.body.gradcamStatus, 'not_configured');

  // When unconfigured, POST /gradcam returns honest not_configured and never hits provider
  const gcHitsBefore = gradcamHits;
  const gcUnconf = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}/gradcam`)
    .set('Authorization', `Bearer ${doc1Token}`)
    .send({ targetClass: 'Infiltration' });
  assert.equal(gcUnconf.status, 200);
  assert.equal(gcUnconf.body.status, 'not_configured');
  assert.equal(gradcamHits, gcHitsBefore);
});

test('PREDICTION TRANSMISSION & FOUR-LABEL VALIDATION: Patient self-analysis sends GridFS bytes and saves validated 4-label output', async () => {
  config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
  config.aiServices.gradcamUrl = `${providerBaseUrl}/gradcam`;
  config.aiServices.timeoutMs = 5000;
  config.aiServices.retries = 0;

  predictHandler = null;
  lastPredictPayload = null;
  const hitsBefore = predictHits;

  const res = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}`)
    .set('Authorization', `Bearer ${pat1Token}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.status, 'complete');
  assert.equal(res.body.inferenceStatus, 'complete');
  assert.equal(res.body.uploadStatus, 'stored');
  assert.equal(predictHits, hitsBefore + 1);

  // Verify actual GridFS image binary and scanId were sent to /predict
  assert.equal(lastPredictPayload.scanId, pat1ScanId);
  assert.ok(Buffer.isBuffer(lastPredictPayload.buffer));
  assert.equal(Buffer.compare(lastPredictPayload.buffer, sampleXrayPng()), 0);

  // Verify schema fields persisted cleanly
  assert.equal(res.body.prediction.modelVersion, 'DenseNet121-V4-CPU-Head');
  assert.equal(res.body.prediction.provider, 'pytorch');
  assert.ok(res.body.prediction.processedAt);
  assert.equal(res.body.prediction.conditions.length, 4);
  const inf = res.body.prediction.conditions.find((c) => c.name === 'Infiltration');
  assert.deepEqual(inf, {
    name: 'Infiltration',
    confidence: 0.42,
    threshold: 0.3151,
    predictedPositive: true,
  });
});

test('VALIDATION & PRESERVATION: Rejects empty, missing/duplicate labels, out-of-range scores, and preserves valid prediction', async () => {
  config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
  config.aiServices.retries = 0;

  // Create fresh scan to verify inferenceStatus=failed separation from uploadStatus
  const freshRes = await request(app)
    .post('/api/v1/scans')
    .set('Authorization', `Bearer ${pat2Token}`)
    .attach('image', sampleXrayPng(), { filename: 'validation-test.png', contentType: 'image/png' });
  assert.equal(freshRes.status, 201);
  const freshId = freshRes.body.scan._id;
  extraScanIds.push(freshId);

  const malformedPayloads = [
    {}, // empty object
    {
      modelVersion: 'v1',
      provider: 'pytorch',
      conditions: [
        { name: 'Infiltration', confidence: 0.5, threshold: 0.3, predictedPositive: true },
        { name: 'Effusion', confidence: 0.2, threshold: 0.3, predictedPositive: false },
        { name: 'Atelectasis', confidence: 0.4, threshold: 0.3, predictedPositive: true },
      ], // missing Nodule
    },
    {
      modelVersion: 'v1',
      provider: 'pytorch',
      conditions: [
        { name: 'Infiltration', confidence: 0.5, threshold: 0.3, predictedPositive: true },
        { name: 'Infiltration', confidence: 0.5, threshold: 0.3, predictedPositive: true },
        { name: 'Atelectasis', confidence: 0.4, threshold: 0.3, predictedPositive: true },
        { name: 'Nodule', confidence: 0.1, threshold: 0.3, predictedPositive: false },
      ], // duplicate Infiltration
    },
    {
      modelVersion: 'v1',
      provider: 'pytorch',
      conditions: [
        { name: 'Infiltration', confidence: 1.4, threshold: 0.3, predictedPositive: true },
        { name: 'Effusion', confidence: 0.2, threshold: 0.3, predictedPositive: false },
        { name: 'Atelectasis', confidence: 0.4, threshold: 0.3, predictedPositive: true },
        { name: 'Nodule', confidence: 0.1, threshold: 0.3, predictedPositive: false },
      ], // score > 1
    },
    {
      modelVersion: 'v1',
      provider: 'pytorch',
      conditions: [
        { name: 'Infiltration', confidence: 0.5, threshold: 0.3, predictedPositive: false },
        { name: 'Effusion', confidence: 0.2, threshold: 0.3, predictedPositive: false },
        { name: 'Atelectasis', confidence: 0.4, threshold: 0.3, predictedPositive: true },
        { name: 'Nodule', confidence: 0.1, threshold: 0.3, predictedPositive: false },
      ], // predictedPositive disagrees with confidence >= threshold
    },
    {
      modelVersion: '',
      provider: 'pytorch',
      conditions: validFourLabelPayload().conditions, // empty modelVersion
    },
  ];

  for (const badBody of malformedPayloads) {
    predictHandler = (_req, res) => res.json(badBody);
    const badRes = await request(app)
      .post(`/api/v1/predictions/${freshId}`)
      .set('Authorization', `Bearer ${pat2Token}`);
    assert.equal(badRes.status, 502);
    assert.equal(badRes.body.status, 'failed');
    assert.equal(badRes.body.error.code, 'INVALID_PREDICTION_RESPONSE');
  }

  // Fresh scan upload status stays 'uploaded'/'stored', inferenceStatus is 'failed', prediction is null
  const getFailed = await request(app)
    .get(`/api/v1/predictions/${freshId}`)
    .set('Authorization', `Bearer ${pat2Token}`);
  assert.equal(getFailed.status, 200);
  assert.equal(getFailed.body.status, 'failed');
  assert.equal(getFailed.body.uploadStatus, 'stored');
  assert.equal(getFailed.body.prediction, null);

  // Now test preservation of pat1ScanId's PREVIOUS VALID prediction when provider returns {}
  predictHandler = (_req, res) => res.json({});
  const retryBad = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}`)
    .set('Authorization', `Bearer ${doc1Token}`);
  assert.equal(retryBad.status, 502);
  assert.equal(retryBad.body.preservedPreviousPrediction, true);
  assert.equal(retryBad.body.prediction.modelVersion, 'DenseNet121-V4-CPU-Head');

  const verifyStillIntact = await request(app)
    .get(`/api/v1/predictions/${pat1ScanId}`)
    .set('Authorization', `Bearer ${doc1Token}`);
  assert.equal(verifyStillIntact.status, 200);
  assert.equal(verifyStillIntact.body.status, 'complete');
  assert.equal(verifyStillIntact.body.prediction.conditions.length, 4);
  assert.equal(verifyStillIntact.body.prediction.conditions[0].confidence, 0.42);
});

test('GRAD-CAM: GET never runs inference, validates targetClass, stores multiple disease PNGs, deduplicates', async () => {
  config.aiServices.gradcamUrl = `${providerBaseUrl}/gradcam`;
  gradcamHandler = null;
  lastGradcamPayload = null;

  // GET must NEVER initiate inference
  const hitsAtGetStart = gradcamHits;
  const getRes = await request(app)
    .get(`/api/v1/predictions/${pat1ScanId}/gradcam?targetClass=Effusion`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.status, 'not_run');
  assert.equal(gradcamHits, hitsAtGetStart);

  // Reject unsupported targetClass
  const badClass = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}/gradcam`)
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({ targetClass: 'Pneumonia' });
  assert.equal(badClass.status, 400);
  assert.equal(badClass.body.error.code, 'INVALID_TARGET_CLASS');

  // Reject non-PNG response from provider without storing in GridFS
  gradcamHandler = (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send({ bogus: true });
  };
  const badPng = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}/gradcam`)
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({ targetClass: 'Effusion' });
  assert.equal(badPng.status, 502);
  assert.equal(badPng.body.error.code, 'INVALID_HEATMAP_RESPONSE');

  // Generate valid PNG for Effusion
  gradcamHandler = (req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('x-model-version', 'DenseNet121-V4-CPU-Head');
    res.setHeader('x-gradcam-layer', 'features.denseblock4');
    res.setHeader('x-scan-id', String(req.body?.scanId || ''));
    res.setHeader('x-target-class', String(req.body?.targetClass || ''));
    res.send(sampleHeatmapPng(1));
  };

  const effRes = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}/gradcam`)
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({ targetClass: 'Effusion' });
  assert.equal(effRes.status, 200);
  assert.equal(effRes.body.status, 'complete');
  assert.equal(effRes.body.targetClass, 'Effusion');
  assert.equal(effRes.body.modelVersion, 'DenseNet121-V4-CPU-Head');
  assert.equal(lastGradcamPayload.scanId, pat1ScanId);
  assert.equal(lastGradcamPayload.targetClass, 'Effusion');
  assert.equal(Buffer.compare(lastGradcamPayload.buffer, sampleXrayPng()), 0);

  // Duplicate POST for Effusion should deduplicate without calling provider again
  const hitsBeforeDup = gradcamHits;
  const dupRes = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}/gradcam`)
    .set('Authorization', `Bearer ${doc1Token}`)
    .send({ targetClass: 'Effusion' });
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.body.deduplicated, true);
  assert.equal(gradcamHits, hitsBeforeDup);

  // Generate second disease heatmap (Nodule) on same scan with distinct PNG bytes
  gradcamHandler = (req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('x-model-version', 'DenseNet121-V4-CPU-Head');
    res.setHeader('x-gradcam-layer', 'features.denseblock4');
    res.send(sampleHeatmapPng(2));
  };
  const nodRes = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}/gradcam`)
    .set('Authorization', `Bearer ${doc1Token}`)
    .send({ targetClass: 'Nodule' });
  assert.equal(nodRes.status, 200);
  assert.equal(nodRes.body.heatmaps.length, 2);

  // Retrieve both disease heatmaps via authenticated endpoint
  const fetchEff = await request(app)
    .get(`/api/v1/scans/${pat1ScanId}/heatmap?targetClass=Effusion`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(fetchEff.status, 200);
  assert.ok(fetchEff.headers['content-type'].includes('image/png'));
  assert.equal(Buffer.compare(fetchEff.body, sampleHeatmapPng(1)), 0);

  const fetchNod = await request(app)
    .get(`/api/v1/scans/${pat1ScanId}/heatmap?targetClass=Nodule`)
    .set('Authorization', `Bearer ${doc1Token}`);
  assert.equal(fetchNod.status, 200);
  assert.equal(Buffer.compare(fetchNod.body, sampleHeatmapPng(2)), 0);

  // Un-generated class still reports not_run via GET without hitting provider
  const getInf = await request(app)
    .get(`/api/v1/predictions/${pat1ScanId}/gradcam?targetClass=Infiltration`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(getInf.status, 200);
  assert.equal(getInf.body.status, 'not_run');
});

test('TIMEOUT, RECOVERY & UNAVAILABLE: Handles provider timeout, dead port, and recovery cleanly', async () => {
  config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
  config.aiServices.timeoutMs = 150;
  config.aiServices.retries = 0;

  // Slow handler exceeding 150ms triggers 504 unavailable
  predictHandler = (_req, res) => {
    setTimeout(() => {
      if (!res.headersSent) res.json(validFourLabelPayload());
    }, 450);
  };
  const timeoutRes = await request(app)
    .post(`/api/v1/predictions/${pat2ScanId}`)
    .set('Authorization', `Bearer ${pat2Token}`);
  assert.equal(timeoutRes.status, 504);
  assert.equal(timeoutRes.body.status, 'unavailable');

  // Verify GET reports unavailable while upload stays intact
  const getUnavail = await request(app)
    .get(`/api/v1/predictions/${pat2ScanId}`)
    .set('Authorization', `Bearer ${pat2Token}`);
  assert.equal(getUnavail.status, 200);
  assert.equal(getUnavail.body.status, 'unavailable');
  assert.equal(getUnavail.body.uploadStatus, 'stored');

  // Recovery when provider responds within timeout
  config.aiServices.timeoutMs = 5000;
  predictHandler = null;
  const recovered = await request(app)
    .post(`/api/v1/predictions/${pat2ScanId}`)
    .set('Authorization', `Bearer ${pat2Token}`);
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.status, 'complete');

  // Unreachable port returns 503 unavailable
  config.aiServices.densenetUrl = 'http://127.0.0.1:59999/predict';
  const deadRes = await request(app)
    .post(`/api/v1/predictions/${pat2ScanId}`)
    .set('Authorization', `Bearer ${pat2Token}`);
  assert.equal(deadRes.status, 503);
  assert.equal(deadRes.body.status, 'unavailable');
  assert.equal(deadRes.body.preservedPreviousPrediction, true);

  config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
});

test('RBAC & SELF-ANALYSIS BOUNDARIES: Blocks cross-patient/unassigned doctor AI calls & keeps reports doctor-only', async () => {
  // Patient 1 cannot run classification, run Grad-CAM, or download Patient 2's heatmap
  const p1PredictP2 = await request(app)
    .post(`/api/v1/predictions/${pat2ScanId}`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(p1PredictP2.status, 403);

  const p1GcP2 = await request(app)
    .post(`/api/v1/predictions/${pat2ScanId}/gradcam`)
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({ targetClass: 'Infiltration' });
  assert.equal(p1GcP2.status, 403);

  const p1HeatmapP2 = await request(app)
    .get(`/api/v1/scans/${pat2ScanId}/heatmap`)
    .set('Authorization', `Bearer ${pat1Token}`);
  assert.equal(p1HeatmapP2.status, 403);

  // Unassigned Doctor 2 cannot analyze Patient 1's or Patient 2's scans
  const d2PredictP1 = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}`)
    .set('Authorization', `Bearer ${doc2Token}`);
  assert.equal(d2PredictP1.status, 403);

  const d2GcP2 = await request(app)
    .post(`/api/v1/predictions/${pat2ScanId}/gradcam`)
    .set('Authorization', `Bearer ${doc2Token}`)
    .send({ targetClass: 'Effusion' });
  assert.equal(d2GcP2.status, 403);

  // Authorized Doctor 1 CAN run prediction on Patient 1's shared scan
  predictHandler = null;
  const d1PredictP1 = await request(app)
    .post(`/api/v1/predictions/${pat1ScanId}`)
    .set('Authorization', `Bearer ${doc1Token}`);
  assert.equal(d1PredictP1.status, 200);

  // Patient 1 still CANNOT create clinical diagnostic reports (doctor-only)
  const patCreateRep = await request(app)
    .post('/api/v1/reports')
    .set('Authorization', `Bearer ${pat1Token}`)
    .send({
      patientId: pat1ProfileId,
      scanId: pat1ScanId,
      clinicalFindings: 'Self attempt',
      impression: 'Self attempt',
    });
  assert.equal(patCreateRep.status, 403);
});

test('AXIOS REGRESSION & ERROR DISTINCTION: Empty object {} passes strict JSON parsing; null fails as request_validation distinct from ml_service_failure', async () => {
  config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
  config.aiServices.gradcamUrl = `${providerBaseUrl}/gradcam`;
  config.aiServices.timeoutMs = 5000;
  config.aiServices.retries = 0;
  predictHandler = null;

  // Verify frontend api.js no longer sends null in predictionsApi.run()
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const frontendApiSource = await fs.readFile(
    path.resolve(testDir, '../../frontend/src/services/api.js'),
    'utf8'
  );
  const runBlockMatch = frontendApiSource.match(/run:\s*\([^)]*\)\s*=>[\s\S]{0,160}/);
  assert.ok(runBlockMatch, 'predictionsApi.run definition should exist');
  assert.match(runBlockMatch[0], /\{\}/, 'predictionsApi.run should pass {} body');
  assert.doesNotMatch(runBlockMatch[0], /,\s*null\s*,/, 'predictionsApi.run must not pass null body');

  // Spin up ephemeral Express HTTP server so actual Axios JSON serialization & headers run over TCP
  const apiServer = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  try {
    const port = apiServer.address().port;
    const axiosClient = axios.create({
      baseURL: `http://127.0.0.1:${port}/api`,
      timeout: 15000,
      proxy: false,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doc1Token}`,
      },
      validateStatus: () => true,
    });

    // 1. Regression check: strict JSON parser rejects literal "null" serialized by Axios
    const hitsBeforeNull = predictHits;
    const nullRes = await axiosClient.post(`/v1/predictions/${pat1ScanId}`, null);
    assert.equal(nullRes.status, 400);
    assert.equal(nullRes.data.error.code, 'INVALID_JSON_BODY');
    assert.equal(nullRes.data.error.category, 'request_validation');
    assert.doesNotMatch(nullRes.data.error.message, /Unexpected token|SyntaxError/i);
    assert.equal(predictHits, hitsBeforeNull, 'Strict JSON rejection must happen before invoking ML provider');

    // 2. Fixed frontend request shape: {} body succeeds with 200 and persists all 4 diseases
    const okRes = await axiosClient.post(`/v1/predictions/${pat1ScanId}`, {});
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.success, true);
    assert.equal(okRes.data.status, 'complete');
    assert.equal(okRes.data.prediction.conditions.length, 4);

    // 3. Invalid request parameter returns category='request_validation' (distinct from ML service failures)
    const badParamRes = await axiosClient.post(`/v1/predictions/${pat1ScanId}/gradcam`, {
      targetClass: 'UnsupportedDisease',
    });
    assert.equal(badParamRes.status, 400);
    assert.equal(badParamRes.data.error.code, 'INVALID_TARGET_CLASS');
    assert.equal(badParamRes.data.error.category, 'request_validation');

    // 4. Upstream ML provider failure returns 502 with category='ml_service_failure'
    config.aiServices.densenetUrl = `${providerBaseUrl}/predict`;
    predictHandler = (_req, res) => res.json({ broken: true });
    const mlFailRes = await axiosClient.post(`/v1/predictions/${pat1ScanId}`, {});
    assert.equal(mlFailRes.status, 502);
    assert.equal(mlFailRes.data.error.code, 'INVALID_PREDICTION_RESPONSE');
    assert.equal(mlFailRes.data.error.category, 'ml_service_failure');
  } finally {
    predictHandler = null;
    await new Promise((resolve) => apiServer.close(resolve));
  }
});
