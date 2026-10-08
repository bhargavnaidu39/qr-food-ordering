import axios from 'axios';

const configuredApiBase = (
  import.meta.env.VITE_API_URL ||
  'https://qr-food-backend-d54u.onrender.com/api'
).replace(/\/+$/, '');

const API_BASE = configuredApiBase.endsWith('/api')
  ? configuredApiBase
  : `${configuredApiBase}/api`;

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ==========================================
// AUTHORIZATION
// ==========================================

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('adminToken');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ==========================================
// RESPONSE HANDLING
// ==========================================

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminInfo');

      window.location.hash = '#/login';
    }

    return Promise.reject(error);
  }
);

// ==========================================
// AUTH
// ==========================================

export const login = (email, password) =>
  api.post('/auth/login', {
    email,
    password,
  });

export const createStaffAccount = (payload) =>
  api.post('/auth/register', payload);

export const setupInitialAdmin = (payload) =>
  api.post('/auth/setup-initial-admin', payload);

// ==========================================
// MENU
// ==========================================

export const getFullMenu = (restaurantId) =>
  api.get(`/menu/restaurant/${restaurantId}/full`);

export const createMenuItem = (payload) =>
  api.post('/menu', payload);

export const updateMenuItem = (itemId, payload) =>
  api.patch(`/menu/${itemId}`, payload);

export const uploadMenuImage = (formData) =>
  api.post('/menu/upload-image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

export const toggleAvailability = (itemId) =>
  api.patch(`/menu/${itemId}/toggle-availability`);

// ==========================================
// TABLES
// ==========================================

export const listTables = (restaurantId) =>
  api.get(`/tables/restaurant/${restaurantId}`);

export const createTable = (payload) =>
  api.post('/tables', payload);

export const toggleTableStatus = (tableId) =>
  api.patch(`/tables/${tableId}/toggle-status`);

// ==========================================
// ANALYTICS
// ==========================================

export const getAnalytics = (
  restaurantId,
  days = 7
) =>
  api.get(
    `/orders/restaurant/${restaurantId}/analytics`,
    {
      params: { days },
    }
  );

export const downloadRestaurantReport = (
  restaurantId,
  days = 7
) =>
  api.get(
    `/reports/restaurant/${restaurantId}`,
    {
      params: { days },
      responseType: 'blob',
    }
  );

// ==========================================
// PAYMENTS
// ==========================================

export const getPendingPayments = (
  restaurantId
) =>
  api.get(
    `/orders/restaurant/${restaurantId}/payments`
  );

export const getPaidOrders = (
  restaurantId
) =>
  api.get(
    `/orders/restaurant/${restaurantId}/paid`
  );

export const markOrderPaid = (
  orderId,
  paymentMethod
) =>
  api.patch(
    `/orders/${orderId}/pay`,
    {
      paymentMethod,
    }
  );

// ==========================================
// CATEGORIES
// ==========================================

export const getCategories = (
  restaurantId
) =>
  api.get(
    `/categories/restaurant/${restaurantId}`
  );

export const createCategory = (payload) =>
  api.post('/categories', payload);

export const updateCategory = (
  categoryId,
  payload
) =>
  api.patch(
    `/categories/${categoryId}`,
    payload
  );

export default api;
