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

export function getApiErrorMessage(err, fallback = 'Request failed. Please try again.') {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  )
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
  seed: () => api.post('/v1/auth/seed'),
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
  complete: (id) => api.patch(`/v1/examination-requests/${encodeURIComponent(id)}/complete`),
}

export const notificationsApi = {
  list: (params = {}, config = {}) => api.get('/v1/notifications', { params, ...config }),
  markRead: (id) => api.patch(`/v1/notifications/${encodeURIComponent(id)}/read`),
  markAllRead: () => api.patch('/v1/notifications/read-all'),
  delete: (id) => api.delete(`/v1/notifications/${encodeURIComponent(id)}`),
}

export const reportsApi = {
  create: (data) => api.post('/v1/reports', data),
  list: (params = {}, config = {}) => api.get('/v1/reports', { params, ...config }),
  get: (id, config = {}) => api.get(`/v1/reports/${encodeURIComponent(id)}`, config),
  update: (id, data) => api.put(`/v1/reports/${encodeURIComponent(id)}`, data),
  finalize: (id, data = {}) => api.patch(`/v1/reports/${encodeURIComponent(id)}/finalize`, data),
  release: (id) => api.patch(`/v1/reports/${encodeURIComponent(id)}/release`),
}

export const adminApi = {
  dashboard: () => api.get('/v1/admin/dashboard'),
  listDoctors: (params = {}) => api.get('/v1/admin/doctors', { params }),
  createDoctor: (data) => api.post('/v1/admin/doctors', data),
  updateDoctor: (id, data) => api.put(`/v1/admin/doctors/${encodeURIComponent(id)}`, data),
  toggleDoctorStatus: (id) => api.patch(`/v1/admin/doctors/${encodeURIComponent(id)}/toggle-status`),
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
    api.post(`/v1/predictions/${encodeURIComponent(scanId)}`, null, {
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
