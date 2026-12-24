import api from './client';

export const listConversations = () => api.get('/chats').then((r) => r.data);
export const openPrivateChat = (userId) => api.post('/chats/private', { user_id: userId }).then((r) => r.data);
export const getMessages = (convId, params = {}) =>
  api.get(`/chats/${convId}/messages`, { params }).then((r) => r.data);
export const sendMessage = (convId, payload) =>
  api.post(`/chats/${convId}/messages`, payload).then((r) => r.data);
export const deleteMessage = (convId, msgId) =>
  api.delete(`/chats/${convId}/messages/${msgId}`).then((r) => r.data);
export const markRead = (convId, messageId = null) =>
  api.post(`/chats/${convId}/read`, { message_id: messageId }).then((r) => r.data);
