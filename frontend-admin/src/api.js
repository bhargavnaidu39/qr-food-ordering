import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('adminToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminInfo');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const login = (email, password) => api.post('/auth/login', { email, password });

// Menu
export const getFullMenu = (restaurantId) => api.get(`/menu/restaurant/${restaurantId}/full`);
export const createMenuItem = (payload) => api.post('/menu', payload);
export const uploadMenuImage = (formData) =>
  api.post('/menu/upload-image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
export const toggleAvailability = (itemId) => api.patch(`/menu/${itemId}/toggle-availability`);

// Tables
export const listTables = (restaurantId) => api.get(`/tables/restaurant/${restaurantId}`);
export const createTable = (payload) => api.post('/tables', payload);

// Analytics
export const getAnalytics = (restaurantId, days = 7) =>
  api.get(`/orders/restaurant/${restaurantId}/analytics`, { params: { days } });
export const downloadRestaurantReport = (restaurantId, days = 7) =>
  api.get(`/reports/restaurant/${restaurantId}`, {
    params: { days },
    responseType: 'blob',
  });
export const getPaidOrders = (restaurantId) =>
  api.get(`/orders/restaurant/${restaurantId}/paid`);
// Payments
export const getPendingPayments = (restaurantId) =>
  api.get(`/orders/restaurant/${restaurantId}/payments`);

export const markOrderPaid = (orderId, paymentMethod) =>
  api.patch(`/orders/${orderId}/pay`, {
    paymentMethod,
  });
  export const updateMenuItem = (itemId, payload) =>
  api.patch(`/menu/${itemId}`, payload);
  // Categories

export const getCategories = (restaurantId) =>
  api.get(`/categories/restaurant/${restaurantId}`);

export const createCategory = (payload) =>
  api.post('/categories', payload);

export const updateCategory = (categoryId, payload) =>
  api.patch(`/categories/${categoryId}`, payload);
export default api;
export const toggleTableStatus = (tableId) =>
  api.patch(`/tables/${tableId}/toggle-status`);