const jwt = require('jsonwebtoken');
const db = require('../config/db');

let ioInstance = null;

// ==========================================================
// INITIALIZE SOCKET.IO
// ==========================================================

function initSockets(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id);

    socket.on('join:kitchen', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(payload?.restaurantId);
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
          !Number.isInteger(restaurantId) ||
          Number(decoded.restaurantId) !== restaurantId ||
          !['admin', 'kitchen', 'waiter'].includes(decoded.role)
        ) {
          return socket.emit('socket:error', { error: 'Access denied' });
        }

        socket.join(`kitchen:${restaurantId}`);
      } catch {
        socket.emit('socket:error', { error: 'Invalid staff session' });
      }
    });

    socket.on('join:admin', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(payload?.restaurantId);
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
          !Number.isInteger(restaurantId) ||
          Number(decoded.restaurantId) !== restaurantId ||
          decoded.role !== 'admin'
        ) {
          return socket.emit('socket:error', { error: 'Access denied' });
        }

        socket.join(`admin:${restaurantId}`);
      } catch {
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
            AND status IN ('active', 'closed')
          LIMIT 1
          `,
          [tableId, sessionToken]
        );

        if (result.rows.length === 0) {
          return socket.emit('socket:error', { error: 'Invalid table session' });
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

// ==========================================================
// NEW WAITER REQUEST
// KITCHEN RECEIVES THIS
// ==========================================================

function emitNewWaiterRequest(
  restaurantId,
  request
) {
  if (!ioInstance) {
    console.log(
      'Socket.IO not initialized'
    );

    return;
  }

  console.log(
    'EMIT waiter:new-request:',
    request
  );

  ioInstance
    .to(`kitchen:${restaurantId}`)
    .emit(
      'waiter:new-request',
      request
    );
}

// ==========================================================
// WAITER STATUS UPDATE
// CUSTOMER + KITCHEN + ADMIN RECEIVE THIS
// ==========================================================

function emitWaiterRequestStatus(
  restaurantId,
  tableId,
  request
) {
  if (!ioInstance) {
    console.log(
      'Socket.IO not initialized'
    );

    return;
  }

  console.log(
    'EMIT waiter:status:',
    request
  );

  // Kitchen
  ioInstance
    .to(`kitchen:${restaurantId}`)
    .emit(
      'waiter:status',
      request
    );

  // Customer table
  ioInstance
    .to(`table:${tableId}`)
    .emit(
      'waiter:status',
      request
    );

  // Admin
  ioInstance
    .to(`admin:${restaurantId}`)
    .emit(
      'waiter:status',
      request
    );
}

// ==========================================================
// ORDER SOCKET FUNCTIONS
// ==========================================================

// ----------------------------------------------------------
// NEW ORDER
// ----------------------------------------------------------

function emitNewOrder(
  restaurantId,
  order
) {
  if (!ioInstance) return;

  ioInstance
    .to(`kitchen:${restaurantId}`)
    .emit(
      'order:new',
      order
    );
}

// ----------------------------------------------------------
// ORDER STATUS CHANGE
// ----------------------------------------------------------

function emitOrderStatusChange(
  restaurantId,
  order
) {
  if (!ioInstance) return;

  // Customer
  ioInstance
    .to(`table:${order.table_id}`)
    .emit(
      'order:status',
      order
    );

  // Kitchen
  ioInstance
    .to(`kitchen:${restaurantId}`)
    .emit(
      'order:status',
      order
    );
}

// ----------------------------------------------------------
// ORDER ITEM STATUS CHANGE
// ----------------------------------------------------------

function emitItemStatusChange(
  restaurantId,
  order
) {
  if (!ioInstance) return;

  // Customer
  ioInstance
    .to(`table:${order.table_id}`)
    .emit(
      'order:item-status',
      order
    );
}

// ----------------------------------------------------------
// PAYMENT UPDATE
// ----------------------------------------------------------

function emitPaymentUpdate(
  restaurantId,
  order
) {
  if (!ioInstance) return;

  // Customer
  ioInstance
    .to(`table:${order.table_id}`)
    .emit(
      'payment:updated',
      order
    );

  // Admin
  ioInstance
    .to(`admin:${restaurantId}`)
    .emit(
      'payment:updated',
      order
    );
}

// ==========================================================
// EXPORT
// ==========================================================

module.exports = {
  initSockets,

  emitNewOrder,
  emitOrderStatusChange,
  emitItemStatusChange,
  emitPaymentUpdate,

  emitNewWaiterRequest,
  emitWaiterRequestStatus,
};
