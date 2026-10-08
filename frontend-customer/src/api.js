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
// TABLE / QR
// --------------------------------------------------

export const resolveTable = (token) =>
  api.get(`/tables/resolve/${token}`);


// --------------------------------------------------
// MENU
// --------------------------------------------------

export const getPublicMenu = (restaurantId) =>
  api.get(`/menu/restaurant/${restaurantId}/public`);


// --------------------------------------------------
// ORDERS
// --------------------------------------------------

export const placeOrder = (data) =>
  api.post('/orders', data);


export const getOrder = (orderId, sessionToken) =>
  api.get(`/orders/${orderId}`, {
    params: {
      sessionToken,
    },
  });


export const getOrderBill = (orderId, sessionToken) =>
  api.get(`/orders/${orderId}/bill`, {
    params: {
      sessionToken,
    },
  });


// --------------------------------------------------
// CANCEL ORDER
// --------------------------------------------------

export const cancelOrder = (
  orderId,
  sessionToken
) =>
  api.patch(
    `/orders/${orderId}/cancel`,
    {
      sessionToken,
    }
  );


// --------------------------------------------------
// WAITER
// --------------------------------------------------

export const callWaiter = (data) =>
  api.post('/waiter-requests', data);


export default api;
