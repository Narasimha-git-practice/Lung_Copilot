import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import Scan from '../models/Scan.js';
import { canUserAccessScan, isValidObjectId } from '../utils/accessControl.js';
import {
  getProviderConfiguration,
  requestClassification,
  requestGradcam,
  requestVqa,
  SUPPORTED_CONDITIONS,
} from '../services/aiClient.js';
import { getGridFSBucket } from '../config/db.js';

export const predictionsRouter = Router();
export const vqaRouter = Router();

// Root provider status (honest not_configured until Python service connected)
predictionsRouter.get('/', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.status(200).json({
    status: cfg.densenetConfigured ? 'configured' : 'not_configured',
    supportedLabels: SUPPORTED_CONDITIONS,
    message: cfg.densenetConfigured
      ? 'DenseNet-121 inference service is configured.'
      : 'ML prediction provider not configured. Connect a Python service to enable this.',
  });
});

vqaRouter.get('/', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.status(200).json({
    status: cfg.vqaConfigured ? 'configured' : 'not_configured',
    message: cfg.vqaConfigured
      ? 'Medical VQA service is configured.'
      : 'Medical VQA provider not configured. Connect a Python service to enable this.',
  });
});

predictionsRouter.use(authenticate);
vqaRouter.use(authenticate);

async function loadScanBuffer(scan) {
  const bucket = getGridFSBucket();
  if (!bucket || !scan.fileId) return null;
  const chunks = [];
  const stream = bucket.openDownloadStream(scan.fileId);
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Public-for-authenticated status & supported labels
predictionsRouter.get('/status', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.json({
    success: true,
    status: cfg.densenetConfigured ? 'configured' : 'not_configured',
    ...cfg,
  });
});

// Get existing prediction or provider status for a specific scan
predictionsRouter.get('/:scanId', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.scanId)) {
      return res.status(400).json({
        error: { code: 'INVALID_SCAN_ID', message: 'Invalid scan ID format.' },
      });
    }

    const scan = await Scan.findById(req.params.scanId).lean();
    if (!scan) {
      return res.status(404).json({
        error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' },
      });
    }

    const allowed = await canUserAccessScan(req.user, scan);
    if (!allowed) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You are not authorized to access this scan.' },
      });
    }

    const cfg = getProviderConfiguration();
    const hasResults = Boolean(scan.prediction?.processedAt);

    if (!hasResults) {
      return res.json({
        success: true,
        scanId: scan._id,
        status: cfg.densenetConfigured ? 'not_run' : 'not_configured',
        supportedLabels: SUPPORTED_CONDITIONS,
        calibrationNotice: cfg.calibrationNotice,
        prediction: null,
        message: cfg.densenetConfigured
          ? 'Analysis has not been executed for this study yet.'
          : 'ML prediction provider is not configured. Connect a Python HTTP service to enable analysis.',
      });
    }

    return res.json({
      success: true,
      scanId: scan._id,
      status: 'complete',
      supportedLabels: SUPPORTED_CONDITIONS,
      calibrationNotice: cfg.calibrationNotice,
      prediction: scan.prediction,
    });
  } catch (err) {
    next(err);
  }
});

// Trigger DenseNet-121 prediction on an authorized scan (doctor/admin only)
predictionsRouter.post('/:scanId', authorize('doctor', 'admin'), async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.scanId)) {
      return res.status(400).json({
        error: { code: 'INVALID_SCAN_ID', message: 'Invalid scan ID format.' },
      });
    }

    const scan = await Scan.findById(req.params.scanId);
    if (!scan) {
      return res.status(404).json({
        error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' },
      });
    }

    const allowed = await canUserAccessScan(req.user, scan);
    if (!allowed) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You are not authorized to analyze this scan.' },
      });
    }

    const cfg = getProviderConfiguration();
    if (!cfg.densenetConfigured) {
      return res.status(200).json({
        success: false,
        scanId: scan._id,
        status: 'not_configured',
        supportedLabels: SUPPORTED_CONDITIONS,
        message: 'ML prediction provider not configured. Connect a Python HTTP service to enable DenseNet-121 analysis.',
      });
    }

    const imageBuffer = await loadScanBuffer(scan);
    if (!imageBuffer) {
      return res.status(404).json({
        error: { code: 'FILE_NOT_FOUND', message: 'Stored image binary is unavailable for inference.' },
      });
    }

    const result = await requestClassification({
      scanId: scan._id,
      imageBuffer,
      mimeType: scan.mimeType,
      filename: scan.originalFilename,
    });

    if (!result.configured) {
      return res.status(200).json({ success: false, ...result });
    }

    // Store returned prediction cleanly
    scan.prediction = {
      conditions: Array.isArray(result.data?.conditions) ? result.data.conditions : [],
      overallConfidence: result.data?.overallConfidence ?? null,
      modelVersion: result.data?.modelVersion || 'DenseNet-121',
      processedAt: new Date(),
      provider: result.data?.provider || 'python-http-service',
    };
    scan.status = 'complete';
    await scan.save();

    return res.json({
      success: true,
      scanId: scan._id,
      status: 'complete',
      supportedLabels: SUPPORTED_CONDITIONS,
      calibrationNotice: cfg.calibrationNotice,
      prediction: scan.prediction,
    });
  } catch (err) {
    next(err);
  }
});

// Grad-CAM status / trigger
predictionsRouter.all('/:scanId/gradcam', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.scanId)) {
      return res.status(400).json({
        error: { code: 'INVALID_SCAN_ID', message: 'Invalid scan ID format.' },
      });
    }

    const scan = await Scan.findById(req.params.scanId).lean();
    if (!scan) {
      return res.status(404).json({ error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' } });
    }

    const allowed = await canUserAccessScan(req.user, scan);
    if (!allowed) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    if (scan.heatmapFileId) {
      return res.json({
        success: true,
        status: 'complete',
        heatmapUrl: `/api/v1/scans/${scan._id}/heatmap`,
      });
    }

    const result = await requestGradcam({ scanId: scan._id, imageBuffer: null });
    return res.status(200).json({
      success: false,
      status: result.status || 'not_configured',
      message: result.message || 'Grad-CAM heatmap provider not configured.',
    });
  } catch (err) {
    next(err);
  }
});

// VQA provider status
vqaRouter.get('/status', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.json({
    success: true,
    status: cfg.vqaConfigured ? 'configured' : 'not_configured',
    vqaConfigured: cfg.vqaConfigured,
  });
});

// Ask VQA or get history for a scan (or 'general' patient health chat)
vqaRouter.all('/:scanId', async (req, res, next) => {
  try {
    const { scanId } = req.params;
    let scan = null;

    if (scanId !== 'general' && scanId !== 'patient-chat') {
      if (!isValidObjectId(scanId)) {
        return res.status(400).json({
          error: { code: 'INVALID_SCAN_ID', message: 'Invalid scan ID format.' },
        });
      }
      scan = await Scan.findById(scanId).lean();
      if (!scan) {
        return res.status(404).json({ error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' } });
      }
      const allowed = await canUserAccessScan(req.user, scan);
      if (!allowed) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to this study.' } });
      }
    }

    const cfg = getProviderConfiguration();
    if (!cfg.vqaConfigured) {
      return res.status(200).json({
        success: false,
        status: 'not_configured',
        scanId: scan?._id || scanId,
        message: 'Medical VQA provider not configured. Connect a Python HTTP service to enable study question answering.',
      });
    }

    if (req.method === 'GET') {
      return res.json({
        success: true,
        status: 'configured',
        scanId: scan?._id || scanId,
        messages: [],
      });
    }

    const question = (req.body?.question || '').trim();
    if (!question) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Question is required.' } });
    }

    const result = await requestVqa({
      scanId: scan?._id || scanId,
      question,
      clinicalContext: scan ? { clinicalNotes: scan.clinicalNotes, filename: scan.originalFilename } : {},
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});
