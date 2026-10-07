import axios from 'axios';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  'https://qr-food-backend-d54u.onrender.com/api';

const axiosInstance = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Resolve QR / table
export const resolveTable = (token) => {
  return axiosInstance.get(
    `/tables/resolve/${token}`
  );
};

// Public menu
export const getPublicMenu = (restaurantId) => {
  return axiosInstance.get(
    `/menu/restaurant/${restaurantId}/public`
  );
};

// Call waiter
export const callWaiter = async (data) => {
  const response = await axiosInstance.post(
    '/waiter-requests',
    data
  );

  return response.data;
};

// Get active waiter request
export const getActiveWaiterRequest = async (
  tableId
) => {
  const response = await axiosInstance.get(
    `/waiter-requests/table/${tableId}/active`
  );

  return response.data;
};

// Update waiter request status
export const updateWaiterRequestStatus = async (
  requestId,
  status
) => {
  const response = await axiosInstance.patch(
    `/waiter-requests/${requestId}/status`,
    { status }
  );

  return response.data;
};

export default axiosInstance;
