import axios from 'axios';

const PRODUCTION_API_URL =
  'https://qr-food-backend-d54u.onrender.com/api';

const configuredApiBase = (
  import.meta.env.VITE_API_URL || ''
).trim();

const isLocalApi =
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(
    configuredApiBase
  );

const API_BASE =
  import.meta.env.DEV && configuredApiBase && isLocalApi
    ? configuredApiBase.replace(/\/+$/, '')
    : PRODUCTION_API_URL;

const axiosInstance = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

export const resolveTable = (token) =>
  axiosInstance.get(
    `/tables/resolve/${encodeURIComponent(token)}`
  );

export const getPublicMenu = (restaurantId) =>
  axiosInstance.get(
    `/menu/restaurant/${Number(restaurantId)}/public`
  );

export const callWaiter = async (data) => {
  const response = await axiosInstance.post(
    '/waiter-requests',
    data
  );
  return response.data;
};

export const getActiveWaiterRequest = async (
  tableId,
  sessionToken
) => {
  const response = await axiosInstance.get(
    `/waiter-requests/table/${Number(tableId)}/active`,
    { params: { sessionToken } }
  );
  return response.data;
};

export const updateWaiterRequestStatus = async (
  requestId,
  status
) => {
  const response = await axiosInstance.patch(
    `/waiter-requests/${Number(requestId)}/status`,
    { status }
  );
  return response.data;
};

export default axiosInstance;
