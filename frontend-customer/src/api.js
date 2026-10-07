import axios from 'axios';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  'https://qr-food-backend-d54u.onrender.com/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Tables
export const resolveTable = (token) =>
  api.get(`/tables/resolve/${token}`);

// Menu
export const getPublicMenu = (restaurantId) =>
  api.get(`/menu/restaurant/${restaurantId}/public`);

// Orders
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

// Cancel Order
export const cancelOrder = (orderId, sessionToken) =>
  api.patch(`/orders/${orderId}/cancel`, {
    sessionToken,
  });

// Waiter
export const callWaiter = (data) =>
  api.post('/waiter-requests', data);

export default api;
