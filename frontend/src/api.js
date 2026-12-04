import axios from 'axios'

const BASE = ''

const api = axios.create({ baseURL: BASE })

export const releasesApi = {
  getAll: () => api.get('/api/v1/releases'),
  getById: (id) => api.get(`/api/v1/releases/${id}`),
  create: (data) => api.post('/api/v1/releases', data),
  updateStatus: (id, status) => api.patch(`/api/v1/releases/${id}/status`, { status }),
  delete: (id) => api.delete(`/api/v1/releases/${id}`),
}

export const deploymentsApi = {
  getAll: () => api.get('/api/v1/deployments'),
  getById: (id) => api.get(`/api/v1/deployments/${id}`),
  create: (releaseId) => api.post('/api/v1/deployments', { releaseId }),
  advance: (id) => api.post(`/api/v1/deployments/${id}/advance`),
  rollback: (id) => api.post(`/api/v1/deployments/${id}/rollback`),
  getStages: (id) => api.get(`/api/v1/deployments/${id}/stages`),
}

export const healthApi = {
  ingestMetrics: (deploymentId, errorRate, avgLatencyMs) =>
    api.post('/api/v1/health-eval/metrics', { deploymentId, errorRate, avgLatencyMs }),
  evaluate: (deploymentId) => api.get(`/api/v1/health-eval/${deploymentId}/evaluate`),
  getMetrics: (deploymentId) => api.get(`/api/v1/health-eval/${deploymentId}/metrics`),
  getAllMetrics: () => api.get('/api/v1/health-eval/metrics'),
  getThresholds: () => api.get('/api/v1/health-eval/thresholds'),
  updateThresholds: (data) => api.put('/api/v1/health-eval/thresholds', data),
}

export const notificationsApi = {
  getAll: () => api.get('/api/v1/notifications'),
  getUnread: () => api.get('/api/v1/notifications/unread'),
  markRead: (id) => api.patch(`/api/v1/notifications/${id}/read`),
  markAllRead: () => api.patch('/api/v1/notifications/read-all'),
}

export const statusApi = {
  summary: () => api.get('/api/v1/status/summary'),
  active: () => api.get('/api/v1/status/active'),
  getById: (id) => api.get(`/api/v1/status/${id}`),
}

export const systemApi = {
  healthRelease: () => api.get('/health/release'),
  healthDeployment: () => api.get('/health/deployment'),
  healthEval: () => api.get('/health/health-eval'),
  healthNotification: () => api.get('/health/notification'),
  circuitBreakers: () => api.get('/actuator/circuitbreakers'),
}
