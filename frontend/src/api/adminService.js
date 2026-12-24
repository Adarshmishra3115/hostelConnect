import api from './client';

export const getStats = () => api.get('/admin/stats').then((r) => r.data);
export const listUsers = (params = {}) => api.get('/admin/users', { params }).then((r) => r.data);
export const updateUserStatus = (id, status) =>
  api.patch(`/admin/users/${id}/status`, { account_status: status }).then((r) => r.data);
export const createAnnouncement = (payload) =>
  api.post('/admin/announcements', payload).then((r) => r.data);
export const deleteAnnouncement = (id) =>
  api.delete(`/admin/announcements/${id}`).then((r) => r.data);
export const listGroups = () => api.get('/admin/groups').then((r) => r.data);
export const createOfficialGroup = (payload) =>
  api.post('/admin/groups', payload).then((r) => r.data);
export const listMessages = () => api.get('/admin/messages').then((r) => r.data);
export const deleteMessage = (id) => api.delete(`/admin/messages/${id}`).then((r) => r.data);
export const listFiles = () => api.get('/admin/files').then((r) => r.data);
export const getSettings = () => api.get('/admin/settings').then((r) => r.data);
export const updateSettings = (patch) => api.patch('/admin/settings', patch).then((r) => r.data);
