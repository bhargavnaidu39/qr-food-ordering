import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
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

export const getOrder = (orderId) =>
  api.get(`/orders/${orderId}`);

export const getOrderBill = (orderId) =>
  api.get(`/orders/${orderId}/bill`);

// Cancel Order
export const cancelOrder = (orderId) =>
  api.patch(`/orders/${orderId}/cancel`);

// Waiter
export const callWaiter = (data) =>
  api.post('/waiter-requests', data);

export default api;