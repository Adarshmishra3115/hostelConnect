import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL,
  withCredentials: true,
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.error ||
      err.response?.data?.message ||
      err.message ||
      'Request failed.';
    const wrapped = new Error(message);
    wrapped.status = err.response?.status;
    wrapped.details = err.response?.data?.details;
    return Promise.reject(wrapped);
  }
);

export default api;
