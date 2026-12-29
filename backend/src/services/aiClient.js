import config from '../config/index.js';
import { validateScanBuffer } from '../utils/fileValidation.js';

export const SUPPORTED_CONDITIONS = ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule'];
const SUPPORTED_SET = new Set(SUPPORTED_CONDITIONS);

export class AiServiceError extends Error {
  constructor(message, { statusCode = 502, code = 'AI_SERVICE_ERROR', status = 'failed' } = {}) {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.status = status;
  }
}

export function isSupportedTargetClass(targetClass) {
  return typeof targetClass === 'string' && SUPPORTED_SET.has(targetClass);
}

/**
 * Resolves either a full endpoint URL (e.g. http://host:8001/predict)
 * or a FastAPI base URL (e.g. http://host:8001) to a concrete route.
 */
export function resolveServiceEndpoint(configuredUrl, defaultPath) {
  if (!configuredUrl) return '';
  const trimmed = String(configuredUrl).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = defaultPath;
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Modular HTTP provider interface for future Python ML microservices
 * (DenseNet-121 classifier, Grad-CAM heatmap generator, Medical VQA chatbot).
 * Until configured via environment variables, returns honest `not_configured` statuses.
 */
export function getProviderConfiguration() {
  const densenetConfigured = Boolean(config.aiServices.densenetUrl);
  const gradcamConfigured = Boolean(config.aiServices.gradcamUrl);
  const vqaConfigured = Boolean(config.aiServices.vqaUrl);
  const timeoutMs =
    Number.isFinite(config.aiServices.timeoutMs) && config.aiServices.timeoutMs > 0
      ? config.aiServices.timeoutMs
      : 15000;

  return {
    densenetConfigured,
    gradcamConfigured,
    vqaConfigured,
    densenetStatus: densenetConfigured ? 'configured' : 'not_configured',
    gradcamStatus: gradcamConfigured ? 'configured' : 'not_configured',
    vqaStatus: vqaConfigured ? 'configured' : 'not_configured',
    inferenceTimeoutMs: timeoutMs,
    recommendedClientTimeoutMs: timeoutMs + 5000,
    supportedLabels: SUPPORTED_CONDITIONS,
    calibrationNotice: 'Model outputs represent uncalibrated relative scores and require physician review.',
  };
}

/**
 * Strictly validates classification JSON from external Python DenseNet-121 service.
 * Rejects empty objects, missing/duplicate labels, non-finite or out-of-range scores,
 * missing thresholds/modelVersion, or predictedPositive mismatches.
 */
export function validatePredictionPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AiServiceError('Inference response must be a JSON object.', {
      statusCode: 502,
      code: 'INVALID_PREDICTION_RESPONSE',
      status: 'failed',
    });
  }

  if (typeof payload.modelVersion !== 'string' || !payload.modelVersion.trim()) {
    throw new AiServiceError('Inference response missing valid modelVersion.', {
      statusCode: 502,
      code: 'INVALID_PREDICTION_RESPONSE',
      status: 'failed',
    });
  }

  if (payload.provider !== undefined && (typeof payload.provider !== 'string' || !payload.provider.trim())) {
    throw new AiServiceError('Inference response contains invalid provider field.', {
      statusCode: 502,
      code: 'INVALID_PREDICTION_RESPONSE',
      status: 'failed',
    });
  }

  if (!Array.isArray(payload.conditions) || payload.conditions.length !== SUPPORTED_CONDITIONS.length) {
    throw new AiServiceError(
      `Inference response must include exactly ${SUPPORTED_CONDITIONS.length} conditions (${SUPPORTED_CONDITIONS.join(', ')}).`,
      { statusCode: 502, code: 'INVALID_PREDICTION_RESPONSE', status: 'failed' }
    );
  }

  const seen = new Set();
  const normalizedByName = new Map();

  for (const item of payload.conditions) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new AiServiceError('Each condition entry must be an object.', {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }

    const { name, confidence, threshold, predictedPositive } = item;
    if (!isSupportedTargetClass(name)) {
      throw new AiServiceError(`Unsupported disease label in prediction: "${String(name)}".`, {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }

    if (seen.has(name)) {
      throw new AiServiceError(`Duplicate disease label in prediction: "${name}".`, {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }
    seen.add(name);

    if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      throw new AiServiceError(`Invalid confidence score for "${name}". Expected finite number in [0, 1].`, {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }

    if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new AiServiceError(`Invalid threshold for "${name}". Expected finite number in [0, 1].`, {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }

    if (typeof predictedPositive !== 'boolean') {
      throw new AiServiceError(`Missing or non-boolean predictedPositive for "${name}".`, {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }

    const expectedPositive = confidence >= threshold;
    if (predictedPositive !== expectedPositive) {
      throw new AiServiceError(
        `Inconsistent predictedPositive (${predictedPositive}) for "${name}" with confidence ${confidence} and threshold ${threshold}.`,
        { statusCode: 502, code: 'INVALID_PREDICTION_RESPONSE', status: 'failed' }
      );
    }

    normalizedByName.set(name, {
      name,
      confidence,
      threshold,
      predictedPositive,
    });
  }

  for (const requiredName of SUPPORTED_CONDITIONS) {
    if (!normalizedByName.has(requiredName)) {
      throw new AiServiceError(`Missing required disease label in prediction: "${requiredName}".`, {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }
  }

  const orderedConditions = SUPPORTED_CONDITIONS.map((label) => normalizedByName.get(label));
  const maxConfidence = Math.max(...orderedConditions.map((c) => c.confidence));

  let overallConfidence = maxConfidence;
  if (payload.overallConfidence !== undefined && payload.overallConfidence !== null) {
    if (
      typeof payload.overallConfidence !== 'number' ||
      !Number.isFinite(payload.overallConfidence) ||
      payload.overallConfidence < 0 ||
      payload.overallConfidence > 1
    ) {
      throw new AiServiceError('Invalid overallConfidence in prediction payload.', {
        statusCode: 502,
        code: 'INVALID_PREDICTION_RESPONSE',
        status: 'failed',
      });
    }
    overallConfidence = payload.overallConfidence;
  }

  return {
    conditions: orderedConditions,
    overallConfidence,
    modelVersion: payload.modelVersion.trim(),
    provider: payload.provider?.trim() || 'python-http-service',
  };
}

/**
 * Bounded-deadline HTTP fetch with safe transient retry for connection resets / 502 / 503.
 */
async function fetchWithTimeoutAndRetry(endpoint, buildRequestInit) {
  const totalBudgetMs =
    Number.isFinite(config.aiServices.timeoutMs) && config.aiServices.timeoutMs > 0
      ? config.aiServices.timeoutMs
      : 15000;
  const maxRetries =
    Number.isFinite(config.aiServices.retries) && config.aiServices.retries >= 0
      ? config.aiServices.retries
      : 1;

  const deadline = Date.now() + totalBudgetMs;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new AiServiceError('AI service request timed out.', {
        statusCode: 504,
        code: 'AI_SERVICE_TIMEOUT',
        status: 'unavailable',
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remainingMs);

    try {
      const response = await fetch(endpoint, {
        ...buildRequestInit(),
        signal: controller.signal,
      });

      if (response.ok) {
        return response;
      }

      if ((response.status === 502 || response.status === 503) && attempt < maxRetries && deadline - Date.now() > 50) {
        continue;
      }

      const statusCategory = response.status === 503 || response.status === 504 ? 'unavailable' : 'failed';
      const mappedStatusCode = response.status === 504 ? 504 : response.status === 503 ? 503 : 502;
      throw new AiServiceError(`AI service responded with HTTP ${response.status}`, {
        statusCode: mappedStatusCode,
        code: statusCategory === 'unavailable' ? 'AI_SERVICE_UNAVAILABLE' : 'AI_PROVIDER_FAILED',
        status: statusCategory,
      });
    } catch (err) {
      if (err instanceof AiServiceError) {
        throw err;
      }
      if (err?.name === 'AbortError' || err?.code === 'ABORT_ERR') {
        throw new AiServiceError('AI service request timed out.', {
          statusCode: 504,
          code: 'AI_SERVICE_TIMEOUT',
          status: 'unavailable',
        });
      }
      if (attempt < maxRetries && deadline - Date.now() > 50) {
        continue;
      }
      if (config.env !== 'test') {
        console.warn('[AI Client] Service connection failure:', err?.message || 'Unknown error');
      }
      throw new AiServiceError('AI inference service is currently unreachable.', {
        statusCode: 503,
        code: 'AI_SERVICE_UNAVAILABLE',
        status: 'unavailable',
      });
    } finally {
      clearTimeout(timer);
    }
  }

  throw new AiServiceError('AI service is unavailable.', {
    statusCode: 503,
    code: 'AI_SERVICE_UNAVAILABLE',
    status: 'unavailable',
  });
}

/**
 * Request classification from external DenseNet-121 HTTP service (POST /predict).
 */
export async function requestClassification({ scanId, imageBuffer, mimeType, filename }) {
  const endpoint = resolveServiceEndpoint(config.aiServices.densenetUrl, '/predict');
  if (!endpoint) {
    return {
      configured: false,
      status: 'not_configured',
      supportedLabels: SUPPORTED_CONDITIONS,
      message: 'DenseNet-121 classification provider is not configured. Connect a Python HTTP inference service to enable analysis.',
    };
  }

  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    throw new AiServiceError('Valid radiograph binary is required for classification.', {
      statusCode: 400,
      code: 'INVALID_IMAGE_BUFFER',
      status: 'failed',
    });
  }

  const response = await fetchWithTimeoutAndRetry(endpoint, () => {
    const formData = new FormData();
    formData.append('scanId', String(scanId));
    formData.append(
      'file',
      new Blob([imageBuffer], { type: mimeType || 'application/octet-stream' }),
      filename || 'scan.png'
    );
    return { method: 'POST', body: formData };
  });

  let rawData;
  try {
    rawData = await response.json();
  } catch {
    throw new AiServiceError('Inference service returned non-JSON response.', {
      statusCode: 502,
      code: 'INVALID_PREDICTION_RESPONSE',
      status: 'failed',
    });
  }

  const validated = validatePredictionPayload(rawData);
  return {
    configured: true,
    status: 'complete',
    data: validated,
  };
}

/**
 * Request Grad-CAM PNG heatmap from external Python HTTP service (POST /gradcam).
 */
export async function requestGradcam({ scanId, imageBuffer, mimeType, filename, targetClass }) {
  const endpoint = resolveServiceEndpoint(config.aiServices.gradcamUrl, '/gradcam');
  if (!endpoint) {
    return {
      configured: false,
      status: 'not_configured',
      supportedLabels: SUPPORTED_CONDITIONS,
      message: 'Grad-CAM heatmap provider is not configured. Connect a Python HTTP service to enable visual localization overlays.',
    };
  }

  if (!isSupportedTargetClass(targetClass)) {
    throw new AiServiceError(
      `Invalid targetClass "${String(targetClass || '')}". Must be one of: ${SUPPORTED_CONDITIONS.join(', ')}.`,
      { statusCode: 400, code: 'INVALID_TARGET_CLASS', status: 'failed' }
    );
  }

  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    throw new AiServiceError('Valid radiograph binary is required to generate Grad-CAM.', {
      statusCode: 400,
      code: 'INVALID_IMAGE_BUFFER',
      status: 'failed',
    });
  }

  const response = await fetchWithTimeoutAndRetry(endpoint, () => {
    const formData = new FormData();
    formData.append('scanId', String(scanId));
    formData.append('targetClass', targetClass);
    formData.append(
      'file',
      new Blob([imageBuffer], { type: mimeType || 'application/octet-stream' }),
      filename || 'scan.png'
    );
    return { method: 'POST', body: formData };
  });

  const echoedScanId = response.headers.get('x-scan-id');
  if (echoedScanId && echoedScanId !== String(scanId)) {
    throw new AiServiceError('Grad-CAM response scan identifier mismatch.', {
      statusCode: 502,
      code: 'INVALID_HEATMAP_RESPONSE',
      status: 'failed',
    });
  }

  const echoedTargetClass = response.headers.get('x-target-class');
  if (echoedTargetClass && echoedTargetClass !== targetClass) {
    throw new AiServiceError('Grad-CAM response targetClass mismatch.', {
      statusCode: 502,
      code: 'INVALID_HEATMAP_RESPONSE',
      status: 'failed',
    });
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json') || contentType.includes('text/')) {
    throw new AiServiceError(`Grad-CAM service must return image/png binary, got "${contentType}".`, {
      statusCode: 502,
      code: 'INVALID_HEATMAP_RESPONSE',
      status: 'failed',
    });
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const pngCheck = validateScanBuffer(buffer, 'image/png');
  if (!pngCheck.valid) {
    throw new AiServiceError(`Grad-CAM service returned invalid PNG binary: ${pngCheck.reason}`, {
      statusCode: 502,
      code: 'INVALID_HEATMAP_RESPONSE',
      status: 'failed',
    });
  }

  return {
    configured: true,
    status: 'complete',
    imageBuffer: buffer,
    modelVersion: response.headers.get('x-model-version')?.trim() || null,
    layer: response.headers.get('x-gradcam-layer')?.trim() || '',
  };
}

/**
 * Optional readiness probe for FastAPI GET /health & GET /model-info.
 */
export async function probeServiceMetadata(serviceUrl) {
  if (!serviceUrl) return { configured: false, status: 'not_configured' };
  let base;
  try {
    const parsed = new URL(serviceUrl);
    base = `${parsed.protocol}//${parsed.host}`;
  } catch {
    return { configured: true, status: 'unavailable' };
  }

  try {
    const healthRes = await fetchWithTimeoutAndRetry(`${base}/health`, () => ({ method: 'GET' }));
    const health = await healthRes.json().catch(() => ({}));
    let modelInfo = null;
    try {
      const infoRes = await fetchWithTimeoutAndRetry(`${base}/model-info`, () => ({ method: 'GET' }));
      modelInfo = await infoRes.json().catch(() => null);
    } catch {
      modelInfo = null;
    }
    return { configured: true, status: 'healthy', health, modelInfo };
  } catch (err) {
    return { configured: true, status: 'unavailable', error: err.message };
  }
}

/**
 * Request Medical VQA response from external Python HTTP service.
 */
export async function requestVqa({ scanId, question, clinicalContext }) {
  const endpoint = resolveServiceEndpoint(config.aiServices.vqaUrl, '/vqa');
  if (!endpoint) {
    return {
      configured: false,
      status: 'not_configured',
      message: 'Medical VQA provider is not configured. Connect a Python HTTP service to enable interactive study Q&A.',
    };
  }

  const response = await fetchWithTimeoutAndRetry(endpoint, () => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scanId, question, clinicalContext }),
  }));

  const data = await response.json();
  return {
    configured: true,
    status: 'complete',
    answer: data.answer,
    disclaimer: data.disclaimer || 'AI-generated informational response; verify clinically.',
  };
}
