import { io } from 'socket.io-client';

const PRODUCTION_SOCKET_URL =
  'https://qr-food-backend-d54u.onrender.com';

const configuredSocketUrl = (
  import.meta.env.VITE_SOCKET_URL || ''
).trim();

const isLocalSocket =
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(
    configuredSocketUrl
  );

const SOCKET_URL =
  import.meta.env.DEV && configuredSocketUrl && isLocalSocket
    ? configuredSocketUrl.replace(/\/+$/, '')
    : PRODUCTION_SOCKET_URL;

export const socket = io(SOCKET_URL, {
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: 10,
  timeout: 10000,
});

export default socket;
