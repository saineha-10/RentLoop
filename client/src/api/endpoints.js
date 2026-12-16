import api from './axios.js'

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  csrf: () => api.get('/csrf-token'),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
}

export const userApi = {
  me: () => api.get('/users/me'),
  updateMe: (payload) => api.patch('/users/me', payload),
  changePassword: (payload) => api.patch('/users/me/password', payload),
}

export const itemApi = {
  list: (params, config = {}) => api.get('/items', { params, ...config }),
  get: (id) => api.get(`/items/${id}`),
  nearby: (params) => api.get('/items/nearby', { params }),
  create: (payload) => api.post('/items', payload),
  update: (id, payload) => api.put(`/items/${id}`, payload),
  remove: (id) => api.delete(`/items/${id}`),
}

export const bookingApi = {
  create: (payload) => api.post('/bookings', payload),
  list: (params) => api.get('/bookings', { params }),
  get: (id) => api.get(`/bookings/${id}`),
  confirm: (id) => api.patch(`/bookings/${id}/confirm`),
  reject: (id) => api.patch(`/bookings/${id}/reject`),
  cancel: (id) => api.patch(`/bookings/${id}/cancel`),
  verifyPickup: (id, payload) => api.post(`/bookings/${id}/verify-pickup`, payload),
  verifyReturn: (id, payload) => api.post(`/bookings/${id}/verify-return`, payload),
  regeneratePickup: (id) => api.post(`/bookings/${id}/regenerate-pickup-code`),
  regenerateReturn: (id) => api.post(`/bookings/${id}/regenerate-return-code`),
  extendRequest: (id, payload) => api.post(`/bookings/${id}/extend-request`, payload),
  approveExtension: (id) => api.patch(`/bookings/${id}/approve-extension`),
  rejectExtension: (id) => api.patch(`/bookings/${id}/reject-extension`),
  extensions: (id) => api.get(`/bookings/${id}/extensions`),
  overdue: () => api.get('/bookings/overdue'),
  recommendations: (id) => api.get(`/bookings/${id}/recommendations`),
}

export const reviewApi = {
  listForItem: (itemId, params) => api.get(`/items/${itemId}/reviews`, { params }),
  createForBooking: (bookingId, payload) => api.post(`/bookings/${bookingId}/review`, payload),
  update: (id, payload) => api.patch(`/reviews/${id}`, payload),
  remove: (id) => api.delete(`/reviews/${id}`),
}

export const uploadApi = {
  // Multipart upload. `files`: File[] (max 6). `kind`: 'items' | 'avatars'.
  // onProgress(percent) fires per request; signal cancels the upload.
  images: (files, { kind = 'items', onProgress, signal } = {}) => {
    const form = new FormData()
    form.append('kind', kind)
    files.forEach((f) => form.append('images', f))
    return api.post('/uploads/images', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      signal,
      onUploadProgress: onProgress
        ? (e) => onProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0)
        : undefined,
    })
  },
}

export const notificationApi = {
  list: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
}

export const analyticsApi = {
  owner: (params) => api.get('/analytics/owner', { params }),
}

export const locationApi = {
  search: (q) => api.get('/location/search', { params: { q } }),
  reverse: (lat, lng) => api.get('/location/reverse', { params: { lat, lng } }),
}
