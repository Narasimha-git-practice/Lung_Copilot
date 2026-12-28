import config from '../config/index.js';

export const SUPPORTED_CONDITIONS = ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule'];

/**
 * Modular HTTP provider interface for future Python ML microservices
 * (DenseNet-121 classifier, Grad-CAM heatmap generator, Medical VQA chatbot).
 * Until configured via environment variables, returns honest `not_configured` statuses.
 */
export function getProviderConfiguration() {
  return {
    densenetConfigured: Boolean(config.aiServices.densenetUrl),
    gradcamConfigured: Boolean(config.aiServices.gradcamUrl || config.aiServices.densenetUrl),
    vqaConfigured: Boolean(config.aiServices.vqaUrl),
    supportedLabels: SUPPORTED_CONDITIONS,
    calibrationNotice: 'Model outputs represent uncalibrated relative scores and require physician review.',
  };
}

/**
 * Request classification from external DenseNet-121 HTTP service.
 */
export async function requestClassification({ scanId, imageBuffer, mimeType, filename }) {
  const endpoint = config.aiServices.densenetUrl;
  if (!endpoint) {
    return {
      configured: false,
      status: 'not_configured',
      supportedLabels: SUPPORTED_CONDITIONS,
      message: 'DenseNet-121 classification provider is not configured. Connect a Python HTTP inference service to enable analysis.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.aiServices.timeoutMs);

  try {
    const formData = new FormData();
    formData.append('scanId', String(scanId));
    formData.append('file', new Blob([imageBuffer], { type: mimeType || 'application/octet-stream' }), filename || 'scan.png');

    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Inference service responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    return {
      configured: true,
      status: 'complete',
      data,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Request Grad-CAM overlay from external Python HTTP service.
 */
export async function requestGradcam({ scanId, imageBuffer, mimeType, filename, targetClass }) {
  const endpoint = config.aiServices.gradcamUrl;
  if (!endpoint) {
    return {
      configured: false,
      status: 'not_configured',
      supportedLabels: SUPPORTED_CONDITIONS,
      message: 'Grad-CAM heatmap provider is not configured. Connect a Python HTTP service to enable visual localization overlays.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.aiServices.timeoutMs);

  try {
    const formData = new FormData();
    formData.append('scanId', String(scanId));
    if (targetClass) formData.append('targetClass', targetClass);
    formData.append('file', new Blob([imageBuffer], { type: mimeType || 'application/octet-stream' }), filename || 'scan.png');

    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Grad-CAM service responded with HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return { configured: true, status: 'complete', data: await response.json() };
    }

    const arrayBuffer = await response.arrayBuffer();
    return { configured: true, status: 'complete', imageBuffer: Buffer.from(arrayBuffer) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Request Medical VQA response from external Python HTTP service.
 */
export async function requestVqa({ scanId, question, clinicalContext }) {
  const endpoint = config.aiServices.vqaUrl;
  if (!endpoint) {
    return {
      configured: false,
      status: 'not_configured',
      message: 'Medical VQA provider is not configured. Connect a Python HTTP service to enable interactive study Q&A.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.aiServices.timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scanId, question, clinicalContext }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`VQA service responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    return {
      configured: true,
      status: 'complete',
      answer: data.answer,
      disclaimer: data.disclaimer || 'AI-generated informational response; verify clinically.',
    };
  } finally {
    clearTimeout(timer);
  }
}
