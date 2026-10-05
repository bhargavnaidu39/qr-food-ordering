import axios from 'axios';

const axiosInstance = axios.create({
  baseURL: 'http://localhost:5000/api'
});

// Resolve QR/table
export const resolveTable = (token) => {
  return axiosInstance.get(`/tables/resolve/${token}`);
};

// Update waiter request status
export const updateWaiterRequestStatus = async (requestId, status) => {
  const response = await axiosInstance.patch(
    `/waiter-requests/${requestId}/status`,
    { status }
  );

  return response.data;
};

// Get public menu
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

export default axiosInstance;