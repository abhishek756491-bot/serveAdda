import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1/',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Har request ke sath automatically Token aur X-Tenant-ID bhejne ke liye
api.interceptors.request.use(
  (config) => {
    const url = (config.url || '').split('?')[0].replace(/^\/+/, '').toLowerCase();
    const isAuthEndpoint = /^(auth\/(login|register|refresh|forgot-password|reset-password)|register\/)/.test(url);
    const isPublicCatalogRequest =
      config.method?.toLowerCase() === 'get' && /^(categories|services|reviews)\//.test(url);

    const token = localStorage.getItem('access_token');
    const tenantId = localStorage.getItem('tenant_slug') || localStorage.getItem('tenant_id') || 'cleanpro';

    if (token && !isAuthEndpoint && !isPublicCatalogRequest) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }
    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    } else {
      delete config.headers['X-Tenant-ID'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const status = error.response?.status;
    if (!request || status !== 401) return Promise.reject(error);
    if (request._authRetried) {
      window.dispatchEvent(new Event('serveadda:auth-expired'));
      return Promise.reject(error);
    }

    const url = (request.url || '').split('?')[0].replace(/^\/+/, '').toLowerCase();
    const isPublicCatalogRequest =
      request.method?.toLowerCase() === 'get' && /^(categories|services|reviews)\//.test(url);
    if (isPublicCatalogRequest || /^(auth\/|register\/)/.test(url)) return Promise.reject(error);

    const refresh = localStorage.getItem('refresh_token');
    if (!refresh) {
      window.dispatchEvent(new Event('serveadda:auth-expired'));
      return Promise.reject(error);
    }

    request._authRetried = true;
    try {
      const refreshed = await axios.post(`${api.defaults.baseURL}auth/refresh/`, { refresh });
      localStorage.setItem('access_token', refreshed.data.access);
      request.headers.Authorization = `Bearer ${refreshed.data.access}`;
      return api(request);
    } catch (refreshError) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('serveadda:auth-expired'));
      return Promise.reject(refreshError);
    }
  }
);

export default api;
