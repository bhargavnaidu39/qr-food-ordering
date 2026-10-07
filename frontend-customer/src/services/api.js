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

// --------------------------------------------------
// RESOLVE QR / TABLE
// --------------------------------------------------

export const resolveTable = (token) => {
  return axiosInstance.get(
    `/tables/resolve/${token}`
  );
};

// --------------------------------------------------
// PUBLIC MENU
// --------------------------------------------------

export const getPublicMenu = (restaurantId) => {
  return axiosInstance.get(
    `/menu/restaurant/${restaurantId}/public`
  );
};

// --------------------------------------------------
// CALL WAITER
// --------------------------------------------------

export const callWaiter = async (data) => {
  const response = await axiosInstance.post(
    '/waiter-requests',
    data
  );

  return response.data;
};

// --------------------------------------------------
// ACTIVE WAITER REQUEST
// --------------------------------------------------

export const getActiveWaiterRequest = async (
  tableId,
  sessionToken
) => {
  const response = await axiosInstance.get(
    `/waiter-requests/table/${tableId}/active`,
    {
      params: {
        sessionToken,
      },
    }
  );

  return response.data;
};

// --------------------------------------------------
// UPDATE WAITER REQUEST
// --------------------------------------------------

export const updateWaiterRequestStatus = async (
  requestId,
  status
) => {
  const response = await axiosInstance.patch(
    `/waiter-requests/${requestId}/status`,
    {
      status,
    }
  );

  return response.data;
};

export default axiosInstance;
