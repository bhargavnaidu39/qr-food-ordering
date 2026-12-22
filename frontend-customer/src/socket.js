import { io } from 'socket.io-client';

const PRODUCTION_SOCKET_URL = 'https://qr-food-backend-d54u.onrender.com';
const configuredSocketUrl = (import.meta.env.VITE_SOCKET_URL || '').trim();
const SOCKET_URL = (configuredSocketUrl || PRODUCTION_SOCKET_URL).replace(/\/+$/, '');

export const socket = io(SOCKET_URL, {
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: 10,
  timeout: 10000,
});

export default socket;
