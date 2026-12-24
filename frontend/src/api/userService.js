import api from './client';

export const listUsers = (q = '') => api.get('/users', { params: { q } }).then((r) => r.data);
export const getUser = (id) => api.get(`/users/${id}`).then((r) => r.data);
export const updateMe = (payload) => api.patch('/users/me', payload).then((r) => r.data);
export const uploadAvatar = (file) => {
  const fd = new FormData();
  fd.append('avatar', file);
  return api.post('/users/me/avatar', fd).then((r) => r.data);
};
export const avatarUrl = (filename) => (filename ? `/api/users/avatar/${encodeURIComponent(filename)}` : null);
