import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const assetUrl = (url) => {
  if (!url) return '';
  if (/^(https?:\/\/|data:image\/)/i.test(url)) return url;
  let normalized = String(url).trim().replace(/\\/g, '/');
  const uploadsIndex = normalized.lastIndexOf('/uploads/');
  if (uploadsIndex >= 0) normalized = normalized.slice(uploadsIndex);
  else if (!normalized.startsWith('/')) normalized = `/${normalized}`;
  const base = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
  return `${base.replace(/\/api\/?$/, '')}${normalized}`;
};

export default api;
