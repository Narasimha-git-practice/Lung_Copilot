/**
 * API Service Layer
 * =================
 * Configured Axios instance for all backend API calls.
 */

import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

// Track active Blob Object URLs so logout can revoke all medical media immediately
const activeObjectUrls = new Set()

export function registerObjectUrl(url) {
  if (url) activeObjectUrls.add(url)
  return url
}

export function revokeRegisteredObjectUrl(url) {
  if (!url) return
  try {
    URL.revokeObjectURL(url)
  } catch {
    // ignore
  }
  activeObjectUrls.delete(url)
}

const RAW_TECHNICAL_ERROR_PATTERN =
  /syntaxerror|unexpected token|entity\.parse\.failed|econnrefused|econnreset|etimedout|enotfound|cast to objectid|buffering timed out|request failed with status code|network error|\n\s*at\s+/i

const REQUEST_VALIDATION_CODES = new Set([
  'INVALID_JSON_BODY',
  'INVALID_SCAN_ID',
  'INVALID_TARGET_CLASS',
  'VALIDATION_ERROR',
  'INVALID_IMAGE_BUFFER',
])

const ML_FAILURE_CODES = new Set([
  'AI_SERVICE_TIMEOUT',
  'AI_SERVICE_UNAVAILABLE',
  'AI_PROVIDER_FAILED',
  'INVALID_PREDICTION_RESPONSE',
  'INVALID_HEATMAP_RESPONSE',
  'INFERENCE_FAILED',
  'GRADCAM_FAILED',
])

/**
 * Classifies clinical AI / API errors cleanly into request_validation vs ml_service_failure
 * vs authorization vs not_found vs network, and sanitizes raw technical error strings so
 * parser/network internals never leak into the clinical UI.
 */
export function classifyClinicalAiError(err, fallback = 'Unable to complete AI analysis right now.') {
  const httpStatus = err?.response?.status
  const errObj = err?.response?.data?.error
  const code = errObj?.code || ''
  const backendCategory = errObj?.category || ''
  const rawMessage = errObj?.message || err?.response?.data?.message || ''

  const isTimeout =
    code === 'AI_SERVICE_TIMEOUT' ||
    err?.code === 'ECONNABORTED' ||
    err?.code === 'ERR_CANCELED' ||
    httpStatus === 504

  if (
    backendCategory === 'request_validation' ||
    REQUEST_VALIDATION_CODES.has(code) ||
    httpStatus === 400 ||
    httpStatus === 422
  ) {
    let message = 'The analysis request could not be validated. Please refresh and try again.'
    if (code === 'INVALID_JSON_BODY') {
      message = 'The analysis request format was invalid. Please refresh the page and retry.'
    } else if (code === 'INVALID_TARGET_CLASS') {
      message = 'Please select a supported lung condition before generating a Grad-CAM heatmap.'
    } else if (code === 'INVALID_SCAN_ID') {
      message = 'The selected chest X-ray identifier is invalid.'
    } else if (rawMessage && !RAW_TECHNICAL_ERROR_PATTERN.test(rawMessage)) {
      message = rawMessage
    }
    return { category: 'request_validation', code, message }
  }

  if (httpStatus === 401 || httpStatus === 403) {
    return {
      category: 'authorization',
      code,
      message:
        httpStatus === 401
          ? 'Your session has expired. Please sign in again.'
          : 'You do not have permission to perform this action on the selected study.',
    }
  }

  if (httpStatus === 404 || code === 'FILE_NOT_FOUND' || code === 'SCAN_NOT_FOUND') {
    return {
      category: 'not_found',
      code,
      message: 'The chest X-ray record or image file could not be found.',
    }
  }

  if (isTimeout) {
    return {
      category: 'ml_service_failure',
      code: code || 'AI_SERVICE_TIMEOUT',
      message: 'The AI analysis service timed out while processing this radiograph. Please try again.',
    }
  }

  if (
    backendCategory === 'ml_service_failure' ||
    ML_FAILURE_CODES.has(code) ||
    httpStatus === 502 ||
    httpStatus === 503
  ) {
    let message = 'The AI analysis service is temporarily unavailable.'
    if (code === 'INVALID_PREDICTION_RESPONSE') {
      message =
        'The AI inference service returned an incomplete or invalid prediction format, so no scores were saved.'
    } else if (code === 'INVALID_HEATMAP_RESPONSE') {
      message = 'The AI visualization service returned an invalid heatmap image.'
    } else if (code === 'AI_PROVIDER_FAILED' || code === 'GRADCAM_FAILED' || httpStatus === 502) {
      message =
        'The AI model service could not process this radiograph image. Please verify the study format or try again.'
    } else if (code === 'AI_SERVICE_UNAVAILABLE' || httpStatus === 503) {
      message =
        'The AI inference service is temporarily unavailable. Your radiograph remains safely stored for physician review.'
    }
    return { category: 'ml_service_failure', code, message }
  }

  if (!err?.response) {
    return {
      category: 'network',
      code: err?.code || 'NETWORK_ERROR',
      message: 'Unable to reach the clinical backend server. Please check your connection and retry.',
    }
  }

  if (rawMessage && !RAW_TECHNICAL_ERROR_PATTERN.test(rawMessage) && (httpStatus || 500) < 500) {
    return { category: 'error', code, message: rawMessage }
  }

  return { category: 'error', code, message: fallback }
}

export function getApiErrorMessage(err, fallback = 'Request failed. Please try again.') {
  const classified = classifyClinicalAiError(err, fallback)
  return classified.message
}

export function clearClientSessionCaches() {
  for (const url of Array.from(activeObjectUrls)) {
    revokeRegisteredObjectUrl(url)
  }
  try {
    sessionStorage.removeItem('access_token')
    sessionStorage.removeItem('user')
    sessionStorage.clear()
    localStorage.removeItem('access_token')
    localStorage.removeItem('user')
  } catch {
    // ignore storage errors
  }
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach Bearer token from per-tab sessionStorage (prevents multi-tab role overwrites)
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Global 401 handling (unless caller explicitly handles inline unauthorized state)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.suppressAuthRedirect) {
      clearClientSessionCaches()
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

/**
 * Fetches protected binary media (X-ray or Grad-CAM image) using Axios blob responseType
 * with AbortController support and structured failure classification.
 */
export async function fetchBinaryMedia(url, { signal } = {}) {
  try {
    const response = await api.get(url, {
      responseType: 'blob',
      signal,
      timeout: 30000,
      suppressAuthRedirect: true,
    })

    const blob = response.data
    const contentType = (response.headers['content-type'] || blob?.type || '').toLowerCase()

    if (contentType.includes('application/dicom')) {
      return {
        ok: false,
        status: 'unsupported',
        message: 'DICOM binary stored securely, but browser image preview requires a DICOM pixel renderer.',
      }
    }

    if (!blob || blob.size === 0 || !contentType.startsWith('image/')) {
      return {
        ok: false,
        status: 'corrupt',
        message: 'Returned media payload is empty or not a supported browser image format.',
      }
    }

    const objectUrl = registerObjectUrl(URL.createObjectURL(blob))
    return { ok: true, status: 'ready', objectUrl, mimeType: contentType }
  } catch (err) {
    if (axios.isCancel(err) || err.code === 'ERR_CANCELED' || err.name === 'CanceledError' || err.name === 'AbortError') {
      return { ok: false, status: 'aborted' }
    }

    const httpStatus = err.response?.status
    if (httpStatus === 401) {
      return { ok: false, status: 'unauthorized', message: 'Authentication required or session expired to view this study.' }
    }
    if (httpStatus === 403) {
      return { ok: false, status: 'forbidden', message: 'You do not have permission to access this medical image.' }
    }
    if (httpStatus === 404) {
      return { ok: false, status: 'missing', message: 'Radiograph image file could not be found.' }
    }
    if (httpStatus === 415 || httpStatus === 400) {
      return { ok: false, status: 'unsupported', message: 'Unsupported or invalid study identifier/format.' }
    }

    return {
      ok: false,
      status: 'error',
      message: 'Network or storage error while loading radiograph image.',
    }
  }
}

export async function checkHealth() {
  const response = await api.get('/health')
  return response.data
}

export const authApi = {
  config: () => api.get('/v1/auth/config'),
  login: (credentials) => api.post('/v1/auth/login', credentials),
  register: (data) => api.post('/v1/auth/register', data),
  seed: () => api.post('/v1/auth/seed', {}),
  me: () => api.get('/v1/auth/me'),
  updateProfile: (data) => api.put('/v1/auth/profile', data),
  listDoctors: (params = {}) => api.get('/v1/auth/doctors', { params }),
}

export const patientsApi = {
  list: (params = {}, config = {}) => api.get('/v1/patients', { params, ...config }),
  search: (query, config = {}) => api.get('/v1/patients/search', { params: { q: query }, ...config }),
  get: (id, config = {}) => api.get(`/v1/patients/${encodeURIComponent(id)}`, config),
  create: (data) => api.post('/v1/patients', data),
  update: (id, data) => api.put(`/v1/patients/${encodeURIComponent(id)}`, data),
  delete: (id) => api.delete(`/v1/patients/${encodeURIComponent(id)}`),
}

let alignedAiTimeoutMs = Math.max(
  20000,
  parseInt(import.meta.env.VITE_AI_TIMEOUT_MS || '35000', 10) || 35000
)

export function getAlignedAiTimeoutMs() {
  return alignedAiTimeoutMs
}

export const scansApi = {
  list: (params = {}, config = {}) => api.get('/v1/scans', { params, ...config }),
  get: (id, config = {}) => api.get(`/v1/scans/${encodeURIComponent(id)}`, config),
  upload: (formData, onUploadProgress) =>
    api.post('/v1/scans', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
      timeout: 60000,
    }),
  delete: (id) => api.delete(`/v1/scans/${encodeURIComponent(id)}`),
  getImagePath: (id) => `/v1/scans/${encodeURIComponent(id)}/image`,
  getHeatmapPath: (id, { targetClass, modelVersion } = {}) => {
    const base = `/v1/scans/${encodeURIComponent(id)}/heatmap`
    const qs = new URLSearchParams()
    if (targetClass) qs.set('targetClass', targetClass)
    if (modelVersion) qs.set('modelVersion', modelVersion)
    const str = qs.toString()
    return str ? `${base}?${str}` : base
  },
  fetchImageBlob: (id, signal) => fetchBinaryMedia(`/v1/scans/${encodeURIComponent(id)}/image`, { signal }),
  fetchHeatmapBlob: (id, { targetClass, modelVersion, signal } = {}) =>
    fetchBinaryMedia(scansApi.getHeatmapPath(id, { targetClass, modelVersion }), { signal }),
}

export const examinationRequestsApi = {
  create: (data) => api.post('/v1/examination-requests', data),
  list: (params = {}, config = {}) => api.get('/v1/examination-requests', { params, ...config }),
  get: (id, config = {}) => api.get(`/v1/examination-requests/${encodeURIComponent(id)}`, config),
  respond: (id, data) => api.patch(`/v1/examination-requests/${encodeURIComponent(id)}/respond`, data),
  attachScan: (id, scanId) => api.patch(`/v1/examination-requests/${encodeURIComponent(id)}/attach-scan`, { scanId }),
  complete: (id) => api.patch(`/v1/examination-requests/${encodeURIComponent(id)}/complete`, {}),
}

export const notificationsApi = {
  list: (params = {}, config = {}) => api.get('/v1/notifications', { params, ...config }),
  markRead: (id) => api.patch(`/v1/notifications/${encodeURIComponent(id)}/read`, {}),
  markAllRead: () => api.patch('/v1/notifications/read-all', {}),
  delete: (id) => api.delete(`/v1/notifications/${encodeURIComponent(id)}`),
}

export const reportsApi = {
  create: (data) => api.post('/v1/reports', data),
  list: (params = {}, config = {}) => api.get('/v1/reports', { params, ...config }),
  get: (id, config = {}) => api.get(`/v1/reports/${encodeURIComponent(id)}`, config),
  update: (id, data) => api.put(`/v1/reports/${encodeURIComponent(id)}`, data),
  finalize: (id, data = {}) => api.patch(`/v1/reports/${encodeURIComponent(id)}/finalize`, data),
  release: (id) => api.patch(`/v1/reports/${encodeURIComponent(id)}/release`, {}),
}

export const adminApi = {
  dashboard: () => api.get('/v1/admin/dashboard'),
  listDoctors: (params = {}) => api.get('/v1/admin/doctors', { params }),
  createDoctor: (data) => api.post('/v1/admin/doctors', data),
  updateDoctor: (id, data) => api.put(`/v1/admin/doctors/${encodeURIComponent(id)}`, data),
  toggleDoctorStatus: (id) => api.patch(`/v1/admin/doctors/${encodeURIComponent(id)}/toggle-status`, {}),
  listPatients: (params = {}) => api.get('/v1/admin/patients', { params }),
  auditLogs: (params = {}) => api.get('/v1/admin/audit-logs', { params }),
  getSettings: () => api.get('/v1/admin/settings'),
  updateSettings: (data) => api.put('/v1/admin/settings', data),
  identityAudit: () => api.get('/v1/admin/identity-audit'),
  repairIdentityLink: (data) => api.post('/v1/admin/identity-audit/repair', data),
}

export const predictionsApi = {
  status: async (config = {}) => {
    const res = await api.get('/v1/predictions/status', config)
    const serverRec = res.data?.recommendedClientTimeoutMs
    if (typeof serverRec === 'number' && Number.isFinite(serverRec) && serverRec > 0) {
      alignedAiTimeoutMs = Math.max(serverRec, DEFAULT_CLIENT_AI_FLOOR)
    }
    return res
  },
  run: (scanId) =>
    api.post(`/v1/predictions/${encodeURIComponent(scanId)}`, {}, {
      timeout: alignedAiTimeoutMs,
    }),
  get: (scanId, config = {}) => api.get(`/v1/predictions/${encodeURIComponent(scanId)}`, config),
  getGradcamStatus: (scanId, params = {}, config = {}) =>
    api.get(`/v1/predictions/${encodeURIComponent(scanId)}/gradcam`, { params, ...config }),
  generateGradcam: (scanId, data = {}) =>
    api.post(`/v1/predictions/${encodeURIComponent(scanId)}/gradcam`, data, {
      timeout: alignedAiTimeoutMs,
    }),
  getGradcam: (scanId, params = {}, config = {}) =>
    api.get(`/v1/predictions/${encodeURIComponent(scanId)}/gradcam`, { params, ...config }),
}

const DEFAULT_CLIENT_AI_FLOOR = 20000

export const vqaApi = {
  status: () => api.get('/v1/vqa/status'),
  ask: (scanId, question) =>
    api.post(`/v1/vqa/${encodeURIComponent(scanId)}`, { question }, { timeout: alignedAiTimeoutMs }),
  getHistory: (scanId) => api.get(`/v1/vqa/${encodeURIComponent(scanId)}`),
}

export default api
