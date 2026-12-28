/**
 * API Service Layer
 * =================
 * Axios instance configured with the backend base URL.
 * All API calls from the frontend go through this module.
 */

import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

/**
 * Configured Axios instance for all backend API calls.
 */
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// -----------------------------------------------------------------------
// Request interceptor — attach auth token when available
// -----------------------------------------------------------------------
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// -----------------------------------------------------------------------
// Response interceptor — handle global errors
// -----------------------------------------------------------------------
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// -----------------------------------------------------------------------
// Health check
// -----------------------------------------------------------------------
export async function checkHealth() {
  const response = await api.get('/health')
  return response.data
}

// -----------------------------------------------------------------------
// Auth
// -----------------------------------------------------------------------
export const authApi = {
  login: (credentials) => api.post('/v1/auth/login', credentials),
  register: (data) => api.post('/v1/auth/register', data),
  me: () => api.get('/v1/auth/me'),
  updateProfile: (data) => api.put('/v1/auth/profile', data),
  listDoctors: (params = {}) => api.get('/v1/auth/doctors', { params }),
}

// -----------------------------------------------------------------------
// Patients (clinical Patient records - doctor/admin use)
// -----------------------------------------------------------------------
export const patientsApi = {
  list: (params = {}) => api.get('/v1/patients', { params }),
  search: (query) => api.get('/v1/patients/search', { params: { q: query } }),
  get: (id) => api.get(`/v1/patients/${id}`),
  create: (data) => api.post('/v1/patients', data),
  update: (id, data) => api.put(`/v1/patients/${id}`, data),
  delete: (id) => api.delete(`/v1/patients/${id}`),
}

// -----------------------------------------------------------------------
// Scans
// -----------------------------------------------------------------------
export const scansApi = {
  list: (params = {}) => api.get('/v1/scans', { params }),
  get: (id) => api.get(`/v1/scans/${id}`),
  upload: (formData, onUploadProgress) =>
    api.post('/v1/scans', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
      timeout: 60000,
    }),
  delete: (id) => api.delete(`/v1/scans/${id}`),
  getImageUrl: (id) => `${BASE_URL}/v1/scans/${id}/image`,
  getHeatmapUrl: (id) => `${BASE_URL}/v1/scans/${id}/heatmap`,
}

// -----------------------------------------------------------------------
// Examination Requests
// -----------------------------------------------------------------------
export const examinationRequestsApi = {
  create: (data) => api.post('/v1/examination-requests', data),
  list: (params = {}) => api.get('/v1/examination-requests', { params }),
  get: (id) => api.get(`/v1/examination-requests/${id}`),
  respond: (id, data) => api.patch(`/v1/examination-requests/${id}/respond`, data),
  complete: (id) => api.patch(`/v1/examination-requests/${id}/complete`),
}

// -----------------------------------------------------------------------
// Notifications
// -----------------------------------------------------------------------
export const notificationsApi = {
  list: (params = {}) => api.get('/v1/notifications', { params }),
  markRead: (id) => api.patch(`/v1/notifications/${id}/read`),
  markAllRead: () => api.patch('/v1/notifications/read-all'),
  delete: (id) => api.delete(`/v1/notifications/${id}`),
}

// -----------------------------------------------------------------------
// Reports
// -----------------------------------------------------------------------
export const reportsApi = {
  create: (data) => api.post('/v1/reports', data),
  list: (params = {}) => api.get('/v1/reports', { params }),
  get: (id) => api.get(`/v1/reports/${id}`),
  update: (id, data) => api.put(`/v1/reports/${id}`, data),
  finalize: (id, data = {}) => api.patch(`/v1/reports/${id}/finalize`, data),
}

// -----------------------------------------------------------------------
// Admin
// -----------------------------------------------------------------------
export const adminApi = {
  dashboard: () => api.get('/v1/admin/dashboard'),
  listDoctors: (params = {}) => api.get('/v1/admin/doctors', { params }),
  createDoctor: (data) => api.post('/v1/admin/doctors', data),
  updateDoctor: (id, data) => api.put(`/v1/admin/doctors/${id}`, data),
  toggleDoctorStatus: (id) => api.patch(`/v1/admin/doctors/${id}/toggle-status`),
  listPatients: (params = {}) => api.get('/v1/admin/patients', { params }),
  auditLogs: (params = {}) => api.get('/v1/admin/audit-logs', { params }),
}

// -----------------------------------------------------------------------
// Predictions (ML placeholder — returns not_configured)
// -----------------------------------------------------------------------
export const predictionsApi = {
  run: (scanId) => api.post(`/v1/predictions/${scanId}`),
  get: (scanId) => api.get(`/v1/predictions/${scanId}`),
  getGradcam: (scanId) => api.get(`/v1/predictions/${scanId}/gradcam`),
}

// -----------------------------------------------------------------------
// VQA (ML placeholder — returns not_configured)
// -----------------------------------------------------------------------
export const vqaApi = {
  ask: (scanId, question) => api.post(`/v1/vqa/${scanId}`, { question }),
  getHistory: (scanId) => api.get(`/v1/vqa/${scanId}`),
}

export default api
