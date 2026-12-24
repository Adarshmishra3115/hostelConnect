import api from './client';

export const uploadFile = (conversationId, file, caption = '', onProgress = null) => {
  const fd = new FormData();
  fd.append('conversation_id', String(conversationId));
  fd.append('caption', caption);
  fd.append('file', file);
  return api
    .post('/files/upload', fd, {
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    })
    .then((r) => r.data);
};

export const listFiles = (q = '') => api.get('/files', { params: { q } }).then((r) => r.data);
export const deleteFile = (id) => api.delete(`/files/${id}`).then((r) => r.data);
export const downloadUrl = (id) => `/api/files/${id}/download`;
export const previewUrl = (id) => `/api/files/${id}/preview`;
