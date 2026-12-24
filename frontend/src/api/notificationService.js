import api from './client';

export const listNotifications = () => api.get('/notifications').then((r) => r.data);
export const markRead = (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data);
export const markAllRead = () => api.patch('/notifications/read-all').then((r) => r.data);
export const listAnnouncements = () => api.get('/announcements').then((r) => r.data);
