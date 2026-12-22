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
const categoryRoutes = require('./routes/categoryRoutes');
const { publicReadRateLimit } = require('./middleware/rateLimit');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  process.env.FRONTEND_CUSTOMER_URL,
  process.env.FRONTEND_KITCHEN_URL,
  process.env.FRONTEND_ADMIN_URL,
  ...(process.env.CORS_ORIGINS || '').split(','),
]
  .filter(Boolean)
  .map((origin) => String(origin).trim().replace(/\/$/, ''))
  .filter(Boolean);

function isAllowedOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  const normalizedOrigin = origin.replace(/\/$/, '');
  if (allowedOrigins.includes(normalizedOrigin)) return callback(null, true);
  return callback(new Error('CORS origin not allowed'));
}

app.use(cors({ origin: isAllowedOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use((req, res, next) => {
  if (typeof req.body === 'undefined') req.body = {};
  next();
});
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  fallthrough: false,
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
}));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: isAllowedOrigin },
  maxHttpBufferSize: 1e6,
});
initSockets(io);

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/test', (req, res) => res.json({ message: 'Backend is working' }));

app.use('/api', publicReadRateLimit);
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/waiter-requests', waiterRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/categories', categoryRoutes);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Image must be 5 MB or smaller.' });
  }
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ error: err.message });
  }
  if (err && err.message === 'CORS origin not allowed') {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  if (err && /valid JPG|PNG|WEBP|GIF/.test(err.message)) {
    return res.status(400).json({ error: err.message });
  }
  if (err && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.status === 404 ? 'Resource not found.' : 'Invalid request.' });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
