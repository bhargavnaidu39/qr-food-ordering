import axios from 'axios';

const PRODUCTION_API_URL = 'https://qr-food-backend-d54u.onrender.com/api';
const configuredApiBase = (import.meta.env.VITE_API_URL || '').trim();
const API_BASE = (configuredApiBase || PRODUCTION_API_URL).replace(/\/+$/, '');

const axiosInstance = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

export const resolveTable = (token) =>
  axiosInstance.get(`/tables/resolve/${encodeURIComponent(token)}`);

export const getPublicMenu = (restaurantId) =>
  axiosInstance.get(`/menu/restaurant/${Number(restaurantId)}/public`);

export const callWaiter = async (data) =>
  (await axiosInstance.post('/waiter-requests', data)).data;

export const getActiveWaiterRequest = async (tableId, sessionToken) =>
  (await axiosInstance.get(`/waiter-requests/table/${Number(tableId)}/active`, {
    params: { sessionToken },
  })).data;

export const updateWaiterRequestStatus = async (requestId, status) =>
  (await axiosInstance.patch(`/waiter-requests/${Number(requestId)}/status`, {
    status,
  })).data;

export default axiosInstance;
