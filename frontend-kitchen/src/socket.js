import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:5000';
import { io } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  'https://qr-food-backend-d54u.onrender.com';

export const socket = io(SOCKET_URL, {
  transports: ['websocket', 'polling'],
});

export default socket;
