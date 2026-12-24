import api from './client';

export const createGroup = (payload) => api.post('/groups', payload).then((r) => r.data);
export const getGroup = (id) => api.get(`/groups/${id}`).then((r) => r.data);
export const renameGroup = (id, name) => api.patch(`/groups/${id}`, { name }).then((r) => r.data);
export const addMembers = (id, userIds) =>
  api.post(`/groups/${id}/members`, { user_ids: userIds }).then((r) => r.data);
export const removeMember = (id, userId) =>
  api.delete(`/groups/${id}/members/${userId}`).then((r) => r.data);
