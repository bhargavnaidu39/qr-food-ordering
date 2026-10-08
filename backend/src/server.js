const path = require('path');
require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const { initSockets } = require('./sockets');
const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const tableRoutes = require('./routes/tables');
const orderRoutes = require('./routes/orders');
const waiterRoutes = require('./routes/waiterRoutes');
const reportRoutes = require('./routes/reportRoutes');
const app = express();
app.use(
  '/uploads',
  express.static(path.join(__dirname, '../uploads'))
);
const server = http.createServer(app);

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  process.env.FRONTEND_CUSTOMER_URL,
  process.env.FRONTEND_KITCHEN_URL,
  process.env.FRONTEND_ADMIN_URL,

  // Current production customer frontend. Keep this explicit so
  // customer QR/menu requests are accepted even if the Render
  // FRONTEND_CUSTOMER_URL variable is missing or stale.
  'https://qr-food-ordering-qnii.onrender.com',

  // Current deployed customer frontend URL.
  'https://qr-food-customer.onrender.com',

  // Production Render frontend.
  // Keep this explicit so the admin setup/login flow still works
  // even if FRONTEND_ADMIN_URL was not added to Render yet.
  'https://qr-food-admin.onrender.com',
]
  .filter(Boolean)
  .map((origin) => String(origin).trim().replace(/\/$/, ''));

console.log('Allowed Origins:', allowedOrigins);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser/server-to-server requests.
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/$/, '');

      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      return callback(new Error('CORS origin not allowed'));
    },
  })
);
app.use(express.json());

// Socket.io shares the same HTTP server as Express, and the same CORS list —
// kitchen/admin dashboards connect via websocket, not polling.
const io = new Server(server, { cors: { origin: allowedOrigins } });
initSockets(io);

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/test', (req, res) => {
  res.json({ message: 'Backend is working' });
});

app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/waiter-requests', waiterRoutes);
app.use('/api/reports', reportRoutes);
const categoryRoutes = require('./routes/categoryRoutes');
app.use('/api/categories', categoryRoutes);
// Centralized error handler — catches anything a route forgot to try/catch
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
