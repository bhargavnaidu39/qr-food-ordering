import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: API_BASE });

// Attach the staff JWT to every request once logged in.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('staffToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A 401 means the session's dead — bounce back to login rather than
// leaving staff staring at a dashboard that silently stopped updating.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('staffToken');
      localStorage.removeItem('staffInfo');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const login = (email, password) => api.post('/auth/login', { email, password });

export const getActiveOrders = (restaurantId) =>
  api.get(`/orders/restaurant/${restaurantId}/active`);
export const getOrder = (orderId) =>
  api.get(`/orders/${orderId}`);

export const updateOrderStatus = (orderId, status) =>
  api.patch(`/orders/${orderId}/status`, { status });

export const updateItemStatus = (orderItemId, itemStatus) =>
  api.patch(`/orders/items/${orderItemId}/status`, { itemStatus });

export default api;
