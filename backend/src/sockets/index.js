const jwt = require('jsonwebtoken');
const db = require('../config/db');

let ioInstance = null;

function initSockets(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id);

    socket.on('join:kitchen', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(payload?.restaurantId);

        if (!token || !Number.isInteger(restaurantId)) {
          return socket.emit('socket:error', { error: 'Invalid staff session' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
          Number(decoded.restaurantId) !== restaurantId ||
          !['admin', 'kitchen'].includes(decoded.role)
        ) {
          return socket.emit('socket:error', { error: 'Access denied' });
        }

        socket.join(`kitchen:${restaurantId}`);
      } catch (err) {
        console.error('join:kitchen error:', err.message);
        socket.emit('socket:error', { error: 'Invalid staff session' });
      }
    });

    socket.on('join:waiter', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(payload?.restaurantId);

        if (!token || !Number.isInteger(restaurantId)) {
          return socket.emit('socket:error', { error: 'Invalid staff session' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
          Number(decoded.restaurantId) !== restaurantId ||
          decoded.role !== 'waiter'
        ) {
          return socket.emit('socket:error', { error: 'Access denied' });
        }

        socket.join(`waiter:${restaurantId}`);
      } catch (err) {
        console.error('join:waiter error:', err.message);
        socket.emit('socket:error', { error: 'Invalid staff session' });
      }
    });

    socket.on('join:admin', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(payload?.restaurantId);

        if (!token || !Number.isInteger(restaurantId)) {
          return socket.emit('socket:error', { error: 'Invalid admin session' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
          Number(decoded.restaurantId) !== restaurantId ||
          decoded.role !== 'admin'
        ) {
          return socket.emit('socket:error', { error: 'Access denied' });
        }

        socket.join(`admin:${restaurantId}`);
      } catch (err) {
        console.error('join:admin error:', err.message);
        socket.emit('socket:error', { error: 'Invalid admin session' });
      }
    });

    socket.on('join:table', async (payload) => {
      try {
        const tableId = Number(payload?.tableId);
        const sessionToken = payload?.sessionToken;

        if (!Number.isInteger(tableId) || !sessionToken) {
          return socket.emit('socket:error', { error: 'Invalid table session' });
        }

        const result = await db.query(
          `
          SELECT 1
          FROM table_sessions
          WHERE table_id = $1
            AND session_token = $2
            AND status = 'active'
          LIMIT 1
          `,
          [tableId, sessionToken]
        );

        if (result.rows.length === 0) {
          return socket.emit('socket:error', {
            error: 'Invalid or expired table session',
          });
        }

        socket.join(`table:${tableId}`);
      } catch (err) {
        console.error('join:table error:', err);
        socket.emit('socket:error', { error: 'Unable to join table' });
      }
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected:', socket.id);
    });
  });
}

function emitNewWaiterRequest(restaurantId, request) {
  if (!ioInstance) return;
  ioInstance.to(`waiter:${restaurantId}`).emit('waiter:new-request', request);
}

function emitWaiterRequestStatus(restaurantId, tableId, request) {
  if (!ioInstance) return;

  ioInstance.to(`waiter:${restaurantId}`).emit('waiter:status', request);
  ioInstance.to(`table:${tableId}`).emit('waiter:status', request);
  ioInstance.to(`admin:${restaurantId}`).emit('waiter:status', request);
}

function emitNewOrder(restaurantId, order) {
  if (!ioInstance) return;
  ioInstance.to(`kitchen:${restaurantId}`).emit('order:new', order);
}

function emitOrderStatusChange(restaurantId, order) {
  if (!ioInstance) return;

  if (order.table_id) {
    ioInstance.to(`table:${order.table_id}`).emit('order:status', order);
  }

  ioInstance.to(`kitchen:${restaurantId}`).emit('order:status', order);
}

function emitItemStatusChange(restaurantId, order) {
  if (!ioInstance) return;

  if (order.table_id) {
    ioInstance.to(`table:${order.table_id}`).emit('order:item-status', order);
  }

  ioInstance.to(`kitchen:${restaurantId}`).emit('order:item-status', order);
}

function emitPaymentUpdate(restaurantId, order) {
  if (!ioInstance) return;

  if (order.table_id) {
    ioInstance.to(`table:${order.table_id}`).emit('payment:updated', order);
  }

  ioInstance.to(`admin:${restaurantId}`).emit('payment:updated', order);
}

module.exports = {
  initSockets,
  emitNewOrder,
  emitOrderStatusChange,
  emitItemStatusChange,
  emitPaymentUpdate,
  emitNewWaiterRequest,
  emitWaiterRequestStatus,
};