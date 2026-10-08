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

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

api.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem('staffToken');

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  },
  (error) =>
    Promise.reject(error)
);

// --------------------------------------------------
// RESPONSE HANDLING
// --------------------------------------------------

api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('staffToken');
      localStorage.removeItem('staffInfo');

      window.location.hash = '#/login';
    }

    return Promise.reject(error);
  }
);

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

export const login = (
  email,
  password
) =>
  api.post('/auth/login', {
    email,
    password,
  });

// --------------------------------------------------
// KITCHEN ORDERS
// --------------------------------------------------

export const getActiveOrders = (
  restaurantId
) =>
  api.get(
    `/orders/restaurant/${restaurantId}/active`
  );

// --------------------------------------------------
// GET ORDER
// --------------------------------------------------

export const getOrder = (
  orderId
) =>
  api.get(
    `/orders/${orderId}`
  );

// --------------------------------------------------
// UPDATE ORDER STATUS
// --------------------------------------------------

export const updateOrderStatus = (
  orderId,
  status
) =>
  api.patch(
    `/orders/${orderId}/status`,
    {
      status,
    }
  );

// --------------------------------------------------
// UPDATE ITEM STATUS
// --------------------------------------------------

export const updateItemStatus = (
  orderItemId,
  itemStatus
) =>
  api.patch(
    `/orders/items/${orderItemId}/status`,
    {
      itemStatus,
    }
  );

// --------------------------------------------------
// EXPORT API
// --------------------------------------------------

export default api;
