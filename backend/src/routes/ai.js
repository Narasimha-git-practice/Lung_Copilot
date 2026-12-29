import { Router } from 'express';
import { Readable } from 'stream';
import { authenticate, authorize } from '../middleware/auth.js';
import Scan from '../models/Scan.js';
import { canUserAccessScan, isValidObjectId } from '../utils/accessControl.js';
import {
  AiServiceError,
  getProviderConfiguration,
  isSupportedTargetClass,
  probeServiceMetadata,
  requestClassification,
  requestGradcam,
  requestVqa,
  SUPPORTED_CONDITIONS,
} from '../services/aiClient.js';
import { getGridFSBucket } from '../config/db.js';

export const predictionsRouter = Router();
export const vqaRouter = Router();

const inFlightClassifications = new Map();
const inFlightGradcams = new Map();

// Root provider status (honest not_configured until Python service connected)
predictionsRouter.get('/', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.status(200).json({
    status: cfg.densenetStatus,
    densenetStatus: cfg.densenetStatus,
    gradcamStatus: cfg.gradcamStatus,
    supportedLabels: SUPPORTED_CONDITIONS,
    message: cfg.densenetConfigured
      ? 'DenseNet-121 inference service is configured.'
      : 'ML prediction provider not configured. Connect a Python service to enable this.',
  });
});

vqaRouter.get('/', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.status(200).json({
    status: cfg.vqaStatus,
    vqaStatus: cfg.vqaStatus,
    message: cfg.vqaConfigured
      ? 'Medical VQA service is configured.'
      : 'Medical VQA provider not configured. Connect a Python service to enable this.',
  });
});

predictionsRouter.use(authenticate);
vqaRouter.use(authenticate);

export async function loadScanBuffer(scan) {
  const bucket = getGridFSBucket();
  if (!bucket || !scan?.fileId) return null;
  const files = await bucket.find({ _id: scan.fileId }).limit(1).toArray();
  if (!files || files.length === 0) return null;

  const chunks = [];
  const stream = bucket.openDownloadStream(scan.fileId);
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);
  return buffer.length > 0 ? buffer : null;
}

async function safeDeleteGridFsFile(bucket, fileId) {
  if (!bucket || !fileId) return;
  try {
    await bucket.delete(fileId);
  } catch {
    // Ignore if already deleted
  }
}

async function saveHeatmapToGridFS({ bucket, scan, targetClass, modelVersion, layer, buffer }) {
  const cleanClass = targetClass.toLowerCase();
  const filename = `gradcam_${scan._id}_${cleanClass}_${Date.now()}.png`;
  const uploadStream = bucket.openUploadStream(filename, {
    contentType: 'image/png',
    metadata: {
      scanId: String(scan._id),
      patientId: String(scan.patientId),
      targetClass,
      modelVersion,
      layer: layer || '',
      type: 'gradcam_heatmap',
    },
  });

  await new Promise((resolve, reject) => {
    Readable.from(buffer).pipe(uploadStream).on('error', reject).on('finish', resolve);
  });

  return uploadStream.id;
}

async function gridFsFileBelongsToScan(bucket, fileId, scanId) {
  if (!bucket || !fileId) return false;
  try {
    const files = await bucket.find({ _id: fileId }).limit(1).toArray();
    if (!files || files.length === 0) return false;
    const metaScanId = files[0].metadata?.scanId;
    if (metaScanId && String(metaScanId) !== String(scanId)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function formatHeatmapsForResponse(scan) {
  const currentPredVersion = scan.prediction?.modelVersion || null;
  const items = Array.isArray(scan.heatmaps) ? scan.heatmaps : [];
  return items.map((h) => ({
    targetClass: h.targetClass,
    modelVersion: h.modelVersion,
    layer: h.layer || '',
    generatedAt: h.generatedAt,
    isStale: Boolean(currentPredVersion && h.modelVersion && h.modelVersion !== currentPredVersion),
    heatmapUrl: `/api/v1/scans/${scan._id}/heatmap?targetClass=${encodeURIComponent(
      h.targetClass
    )}&modelVersion=${encodeURIComponent(h.modelVersion)}`,
  }));
}

function findBestHeatmap(scan, targetClass, requestedModelVersion = null) {
  const items = Array.isArray(scan.heatmaps) ? scan.heatmaps : [];
  if (items.length === 0) return null;

  const byClass = targetClass ? items.filter((h) => h.targetClass === targetClass) : items;
  if (byClass.length === 0) return null;

  if (requestedModelVersion) {
    return byClass.find((h) => h.modelVersion === requestedModelVersion) || null;
  }

  const predModelVersion = scan.prediction?.modelVersion || null;
  if (predModelVersion) {
    return byClass.find((h) => h.modelVersion === predModelVersion) || null;
  }

  return [...byClass].sort(
    (a, b) => new Date(b.generatedAt || 0).getTime() - new Date(a.generatedAt || 0).getTime()
  )[0];
}

// Authenticated AI provider status & aligned timeout settings
predictionsRouter.get('/status', async (req, res) => {
  const cfg = getProviderConfiguration();
  let probes = undefined;
  if (req.query.probe === 'true') {
    const [densenetProbe, gradcamProbe] = await Promise.all([
      probeServiceMetadata(process.env.DENSENET_SERVICE_URL || process.env.ML_PREDICTION_URL || ''),
      probeServiceMetadata(process.env.GRADCAM_SERVICE_URL || ''),
    ]);
    probes = { densenet: densenetProbe, gradcam: gradcamProbe };
  }
  return res.json({
    success: true,
    status: cfg.densenetStatus,
    ...cfg,
    ...(probes ? { probes } : {}),
  });
});

// Get existing prediction & honest status for a specific scan
predictionsRouter.get('/:scanId', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.scanId)) {
      return res.status(400).json({
        error: { code: 'INVALID_SCAN_ID', category: 'request_validation', message: 'Invalid scan ID format.' },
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
    const hasValidPrediction =
      Boolean(scan.prediction?.processedAt) &&
      Array.isArray(scan.prediction?.conditions) &&
      scan.prediction.conditions.length === SUPPORTED_CONDITIONS.length;
    const heatmaps = formatHeatmapsForResponse(scan);
    const isProcessing = inFlightClassifications.has(String(scan._id)) || scan.inferenceStatus === 'processing';

    let inferenceStatus = 'not_run';
    let message = '';

    if (hasValidPrediction) {
      inferenceStatus = 'complete';
    } else if (isProcessing) {
      inferenceStatus = 'processing';
      message = 'AI inference is currently running for this study.';
    } else if (scan.inferenceStatus === 'failed') {
      inferenceStatus = 'failed';
      message = scan.inferenceError || 'Last inference run failed or returned invalid output.';
    } else if (scan.inferenceStatus === 'unavailable') {
      inferenceStatus = 'unavailable';
      message = scan.inferenceError || 'AI inference service was unavailable or timed out.';
    } else if (!cfg.densenetConfigured) {
      inferenceStatus = 'not_configured';
      message =
        'ML prediction provider is not configured. Connect a Python HTTP service to enable analysis.';
    } else {
      inferenceStatus = 'not_run';
      message = 'Analysis has not been executed for this study yet.';
    }

    return res.json({
      success: true,
      scanId: scan._id,
      status: inferenceStatus,
      uploadStatus: scan.fileId ? 'stored' : 'missing',
      inferenceStatus,
      lastInferenceError: scan.inferenceError || null,
      errorCategory:
        inferenceStatus === 'failed' || inferenceStatus === 'unavailable'
          ? 'ml_service_failure'
          : null,
      gradcamConfigured: cfg.gradcamConfigured,
      gradcamStatus:
        heatmaps.some((h) => !h.isStale)
          ? 'complete'
          : cfg.gradcamConfigured
            ? scan.gradcamStatus || 'not_run'
            : 'not_configured',
      heatmaps,
      supportedLabels: SUPPORTED_CONDITIONS,
      calibrationNotice: cfg.calibrationNotice,
      preliminaryNotice:
        req.user.role === 'patient'
          ? 'Preliminary AI scores are informational only and must be reviewed by a licensed physician before clinical decisions.'
          : undefined,
      prediction: hasValidPrediction ? scan.prediction : null,
      message: message || undefined,
    });
  } catch (err) {
    next(err);
  }
});

// Trigger DenseNet-121 prediction on an authorized scan (doctor, admin, or owning patient)
predictionsRouter.post(
  '/:scanId',
  authorize('doctor', 'admin', 'patient'),
  async (req, res, next) => {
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
          message:
            'ML prediction provider not configured. Connect a Python HTTP service to enable DenseNet-121 analysis.',
        });
      }

      const scanKey = String(scan._id);
      if (inFlightClassifications.has(scanKey)) {
        const sharedOutcome = await inFlightClassifications.get(scanKey);
        return res.status(sharedOutcome.httpStatus).json(sharedOutcome.body);
      }

      const runPromise = (async () => {
        const imageBuffer = await loadScanBuffer(scan);
        if (!imageBuffer) {
          return {
            httpStatus: 404,
            body: {
              success: false,
              error: {
                code: 'FILE_NOT_FOUND',
                message: 'Stored image binary is unavailable for inference.',
              },
            },
          };
        }

        const previousPrediction =
          scan.prediction?.processedAt &&
          Array.isArray(scan.prediction?.conditions) &&
          scan.prediction.conditions.length === SUPPORTED_CONDITIONS.length
            ? {
                conditions: scan.prediction.conditions.map((c) => ({
                  name: c.name,
                  confidence: c.confidence,
                  threshold: c.threshold,
                  predictedPositive: c.predictedPositive,
                })),
                overallConfidence: scan.prediction.overallConfidence ?? null,
                modelVersion: scan.prediction.modelVersion ?? null,
                processedAt: scan.prediction.processedAt,
                provider: scan.prediction.provider ?? null,
              }
            : null;

        if (!previousPrediction) {
          scan.inferenceStatus = 'processing';
        }
        scan.lastInferenceAttemptAt = new Date();
        await scan.save();

        try {
          const result = await requestClassification({
            scanId: scan._id,
            imageBuffer,
            mimeType: scan.mimeType,
            filename: scan.originalFilename,
          });

          if (!result.configured) {
            if (!previousPrediction) {
              scan.inferenceStatus = 'not_run';
              await scan.save();
            }
            return { httpStatus: 200, body: { success: false, ...result } };
          }

          scan.prediction = {
            conditions: result.data.conditions,
            overallConfidence: result.data.overallConfidence,
            modelVersion: result.data.modelVersion,
            processedAt: new Date(),
            provider: result.data.provider,
          };
          scan.inferenceStatus = 'complete';
          scan.inferenceError = '';
          scan.status = 'complete';
          await scan.save();

          return {
            httpStatus: 200,
            body: {
              success: true,
              scanId: scan._id,
              status: 'complete',
              inferenceStatus: 'complete',
              uploadStatus: scan.fileId ? 'stored' : 'missing',
              supportedLabels: SUPPORTED_CONDITIONS,
              calibrationNotice: cfg.calibrationNotice,
              prediction: scan.prediction,
              heatmaps: formatHeatmapsForResponse(scan),
            },
          };
        } catch (err) {
          const errStatus = err instanceof AiServiceError && err.status === 'unavailable' ? 'unavailable' : 'failed';
          const httpStatus = err instanceof AiServiceError ? err.statusCode : 502;
          const errCode = err instanceof AiServiceError ? err.code : 'INFERENCE_FAILED';

          // Never overwrite a valid previous prediction with an invalid or failed result
          if (previousPrediction) {
            scan.prediction = previousPrediction;
            scan.inferenceStatus = 'complete';
            scan.status = 'complete';
          } else {
            scan.inferenceStatus = errStatus;
          }
          scan.inferenceError = err.message || 'Inference service failed.';
          scan.lastInferenceAttemptAt = new Date();
          await scan.save();

          return {
            httpStatus,
            body: {
              success: false,
              scanId: scan._id,
              status: errStatus,
              preservedPreviousPrediction: Boolean(previousPrediction),
              prediction: previousPrediction,
              error: {
                code: errCode,
                category: 'ml_service_failure',
                message: err.message || 'Inference service failed.',
              },
            },
          };
        }
      })();

      inFlightClassifications.set(scanKey, runPromise);
      try {
        const outcome = await runPromise;
        return res.status(outcome.httpStatus).json(outcome.body);
      } finally {
        inFlightClassifications.delete(scanKey);
      }
    } catch (err) {
      next(err);
    }
  }
);

// GET Grad-CAM status / stored heatmap metadata ONLY (never triggers external inference)
predictionsRouter.get('/:scanId/gradcam', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.scanId)) {
      return res.status(400).json({
        error: { code: 'INVALID_SCAN_ID', category: 'request_validation', message: 'Invalid scan ID format.' },
      });
    }

    const targetClass = req.query?.targetClass ? String(req.query.targetClass).trim() : null;
    if (targetClass && !isSupportedTargetClass(targetClass)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_TARGET_CLASS',
          category: 'request_validation',
          message: `Invalid targetClass "${targetClass}". Supported classes: ${SUPPORTED_CONDITIONS.join(', ')}.`,
        },
      });
    }

    const requestedModelVersion = req.query?.modelVersion
      ? String(req.query.modelVersion).trim()
      : null;

    const scan = await Scan.findById(req.params.scanId).lean();
    if (!scan) {
      return res.status(404).json({ error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' } });
    }

    const allowed = await canUserAccessScan(req.user, scan);
    if (!allowed) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const cfg = getProviderConfiguration();
    const bucket = getGridFSBucket();
    const formattedHeatmaps = formatHeatmapsForResponse(scan);
    const match = findBestHeatmap(scan, targetClass, requestedModelVersion);

    let hasVerifiedMatch = false;
    if (match) {
      hasVerifiedMatch = await gridFsFileBelongsToScan(bucket, match.fileId, scan._id);
    } else if (!targetClass && scan.heatmapFileId) {
      const legacyValid = await gridFsFileBelongsToScan(bucket, scan.heatmapFileId, scan._id);
      if (legacyValid) {
        return res.json({
          success: true,
          scanId: scan._id,
          status: 'complete',
          gradcamConfigured: cfg.gradcamConfigured,
          heatmapUrl: `/api/v1/scans/${scan._id}/heatmap`,
          heatmaps: formattedHeatmaps,
        });
      }
    }

    if (hasVerifiedMatch && match) {
      return res.json({
        success: true,
        scanId: scan._id,
        status: 'complete',
        gradcamConfigured: cfg.gradcamConfigured,
        targetClass: match.targetClass,
        modelVersion: match.modelVersion,
        layer: match.layer || '',
        generatedAt: match.generatedAt,
        heatmapUrl: `/api/v1/scans/${scan._id}/heatmap?targetClass=${encodeURIComponent(
          match.targetClass
        )}&modelVersion=${encodeURIComponent(match.modelVersion)}`,
        heatmaps: formattedHeatmaps,
      });
    }

    const hasAnyStaleForClass =
      Boolean(targetClass) &&
      Array.isArray(scan.heatmaps) &&
      scan.heatmaps.some((h) => h.targetClass === targetClass);

    let status = cfg.gradcamConfigured ? 'not_run' : 'not_configured';
    if (scan.gradcamStatus === 'processing') status = 'processing';
    else if (scan.gradcamStatus === 'failed' && !hasVerifiedMatch) status = 'failed';
    else if (scan.gradcamStatus === 'unavailable' && !hasVerifiedMatch) status = 'unavailable';

    return res.status(200).json({
      success: cfg.gradcamConfigured && status === 'not_run' ? false : false,
      scanId: scan._id,
      status,
      gradcamConfigured: cfg.gradcamConfigured,
      targetClass: targetClass || null,
      staleOverlayDetected: Boolean(hasAnyStaleForClass && scan.prediction?.modelVersion),
      heatmaps: formattedHeatmaps,
      supportedLabels: SUPPORTED_CONDITIONS,
      message: !cfg.gradcamConfigured
        ? 'Grad-CAM heatmap provider not configured.'
        : hasAnyStaleForClass && scan.prediction?.modelVersion
          ? `Stored heatmap for "${targetClass}" belongs to an earlier model version; re-generate for ${scan.prediction.modelVersion}.`
          : scan.gradcamError || 'Grad-CAM heatmap has not been generated for this selection yet.',
    });
  } catch (err) {
    next(err);
  }
});

// POST Grad-CAM generation for a specific validated target class (doctor, admin, or owning patient)
predictionsRouter.post(
  '/:scanId/gradcam',
  authorize('doctor', 'admin', 'patient'),
  async (req, res, next) => {
    try {
      if (!isValidObjectId(req.params.scanId)) {
        return res.status(400).json({
          error: { code: 'INVALID_SCAN_ID', message: 'Invalid scan ID format.' },
        });
      }

      const targetClass = String(req.body?.targetClass || req.query?.targetClass || '').trim();
      if (!isSupportedTargetClass(targetClass)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_TARGET_CLASS',
            category: 'request_validation',
            message: `targetClass is required and must be one of: ${SUPPORTED_CONDITIONS.join(', ')}.`,
          },
        });
      }

      const scan = await Scan.findById(req.params.scanId);
      if (!scan) {
        return res.status(404).json({ error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' } });
      }

      const allowed = await canUserAccessScan(req.user, scan);
      if (!allowed) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied.' } });
      }

      const cfg = getProviderConfiguration();
      if (!cfg.gradcamConfigured) {
        return res.status(200).json({
          success: false,
          scanId: scan._id,
          status: 'not_configured',
          gradcamConfigured: false,
          targetClass,
          supportedLabels: SUPPORTED_CONDITIONS,
          message:
            'Grad-CAM heatmap provider not configured. Connect a Python HTTP service to enable visual localization overlays.',
        });
      }

      const requestedModelVersion =
        (typeof req.body?.modelVersion === 'string' && req.body.modelVersion.trim()) ||
        scan.prediction?.modelVersion ||
        null;
      const force = Boolean(req.body?.force);
      const bucket = getGridFSBucket();

      if (!force) {
        const existing = findBestHeatmap(scan, targetClass, requestedModelVersion);
        if (existing && (await gridFsFileBelongsToScan(bucket, existing.fileId, scan._id))) {
          return res.status(200).json({
            success: true,
            deduplicated: true,
            scanId: scan._id,
            status: 'complete',
            targetClass: existing.targetClass,
            modelVersion: existing.modelVersion,
            layer: existing.layer || '',
            generatedAt: existing.generatedAt,
            heatmapUrl: `/api/v1/scans/${scan._id}/heatmap?targetClass=${encodeURIComponent(
              existing.targetClass
            )}&modelVersion=${encodeURIComponent(existing.modelVersion)}`,
            heatmaps: formatHeatmapsForResponse(scan),
          });
        }
      }

      const lockKey = `${scan._id}:${targetClass}:${requestedModelVersion || 'latest'}`;
      if (inFlightGradcams.has(lockKey)) {
        const sharedOutcome = await inFlightGradcams.get(lockKey);
        return res.status(sharedOutcome.httpStatus).json(sharedOutcome.body);
      }

      const runPromise = (async () => {
        if (!bucket) {
          return {
            httpStatus: 503,
            body: {
              success: false,
              error: { code: 'GRIDFS_UNAVAILABLE', message: 'GridFS storage is unavailable.' },
            },
          };
        }

        const imageBuffer = await loadScanBuffer(scan);
        if (!imageBuffer) {
          return {
            httpStatus: 404,
            body: {
              success: false,
              error: {
                code: 'FILE_NOT_FOUND',
                message: 'Stored X-ray binary is unavailable for Grad-CAM generation.',
              },
            },
          };
        }

        let uploadedFileId = null;
        try {
          const result = await requestGradcam({
            scanId: scan._id,
            imageBuffer,
            mimeType: scan.mimeType,
            filename: scan.originalFilename,
            targetClass,
          });

          if (!result.configured) {
            return { httpStatus: 200, body: { success: false, ...result } };
          }

          const modelVersion =
            result.modelVersion || requestedModelVersion || scan.prediction?.modelVersion || 'DenseNet121';
          const layer =
            result.layer ||
            (typeof req.body?.layer === 'string' ? req.body.layer.trim() : '') ||
            'features.denseblock4';
          const generatedAt = new Date();

          uploadedFileId = await saveHeatmapToGridFS({
            bucket,
            scan,
            targetClass,
            modelVersion,
            layer,
            buffer: result.imageBuffer,
          });

          // Replace any existing entry for the exact same (targetClass, modelVersion) cleanly without orphans
          const remaining = [];
          const supersededFileIds = [];
          for (const entry of scan.heatmaps || []) {
            if (entry.targetClass === targetClass && entry.modelVersion === modelVersion) {
              if (entry.fileId) supersededFileIds.push(entry.fileId);
            } else {
              remaining.push(entry);
            }
          }

          remaining.push({
            targetClass,
            fileId: uploadedFileId,
            modelVersion,
            layer,
            generatedAt,
          });

          scan.heatmaps = remaining;
          scan.heatmapFileId = uploadedFileId;
          scan.gradcamStatus = 'complete';
          scan.gradcamError = '';
          await scan.save();

          for (const oldId of supersededFileIds) {
            await safeDeleteGridFsFile(bucket, oldId);
          }

          return {
            httpStatus: 200,
            body: {
              success: true,
              deduplicated: false,
              scanId: scan._id,
              status: 'complete',
              targetClass,
              modelVersion,
              layer,
              generatedAt,
              heatmapUrl: `/api/v1/scans/${scan._id}/heatmap?targetClass=${encodeURIComponent(
                targetClass
              )}&modelVersion=${encodeURIComponent(modelVersion)}`,
              heatmaps: formatHeatmapsForResponse(scan),
            },
          };
        } catch (err) {
          if (uploadedFileId) {
            await safeDeleteGridFsFile(bucket, uploadedFileId);
          }
          const errStatus = err instanceof AiServiceError && err.status === 'unavailable' ? 'unavailable' : 'failed';
          const httpStatus = err instanceof AiServiceError ? err.statusCode : 502;
          const errCode = err instanceof AiServiceError ? err.code : 'GRADCAM_FAILED';

          // Preserve existing heatmaps; only record error metadata
          if (!scan.heatmaps || scan.heatmaps.length === 0) {
            scan.gradcamStatus = errStatus;
          }
          scan.gradcamError = err.message || 'Grad-CAM generation failed.';
          await scan.save().catch(() => {});

          return {
            httpStatus,
            body: {
              success: false,
              scanId: scan._id,
              targetClass,
              status: errStatus,
              error: {
                code: errCode,
                category: 'ml_service_failure',
                message: err.message || 'Grad-CAM generation failed.',
              },
            },
          };
        }
      })();

      inFlightGradcams.set(lockKey, runPromise);
      try {
        const outcome = await runPromise;
        return res.status(outcome.httpStatus).json(outcome.body);
      } finally {
        inFlightGradcams.delete(lockKey);
      }
    } catch (err) {
      next(err);
    }
  }
);

// VQA provider status
vqaRouter.get('/status', (_req, res) => {
  const cfg = getProviderConfiguration();
  return res.json({
    success: true,
    status: cfg.vqaStatus,
    vqaConfigured: cfg.vqaConfigured,
    recommendedClientTimeoutMs: cfg.recommendedClientTimeoutMs,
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
