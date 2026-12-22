import axios from 'axios';

const PRODUCTION_API_URL = 'https://qr-food-backend-d54u.onrender.com/api';
const configuredApiBase = (import.meta.env.VITE_API_URL || '').trim();
const API_BASE = (configuredApiBase || PRODUCTION_API_URL).replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

export const resolveTable = (token) =>
  api.get(`/tables/resolve/${encodeURIComponent(token)}`);

export const getPublicMenu = (restaurantId) =>
  api.get(`/menu/restaurant/${Number(restaurantId)}/public`);

export const placeOrder = (data) => api.post('/orders', data);

export const getOrder = (orderId, sessionToken) =>
  api.get(`/orders/${orderId}`, { params: { sessionToken } });

export const getOrderBill = (orderId, sessionToken) =>
  api.get(`/orders/${orderId}/bill`, { params: { sessionToken } });

export const cancelOrder = (orderId, sessionToken) =>
  api.patch(`/orders/${orderId}/cancel`, { sessionToken });

export const callWaiter = (data) => api.post('/waiter-requests', data);

export default api;
