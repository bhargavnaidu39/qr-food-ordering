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

    // ======================================================
    // JOIN KITCHEN ROOM
    // ======================================================

    socket.on('join:kitchen', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(
          payload?.restaurantId
        );

        if (!token || !Number.isInteger(restaurantId)) {
          return socket.emit('socket:error', {
            error: 'Invalid staff session',
          });
        }

        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET
        );

        if (
          Number(decoded.restaurantId) !== restaurantId ||
          !['admin', 'kitchen'].includes(decoded.role)
        ) {
          return socket.emit('socket:error', {
            error: 'Access denied',
          });
        }

        socket.join(`kitchen:${restaurantId}`);

        console.log(
          `Socket ${socket.id} joined kitchen:${restaurantId}`
        );

    // ======================================================
    // JOIN WAITER ROOM
    // ======================================================

    socket.on('join:waiter', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(payload?.restaurantId);

        if (!token || !Number.isInteger(restaurantId)) {
          return socket.emit('socket:error', {
            error: 'Invalid staff session',
          });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
          Number(decoded.restaurantId) !== restaurantId ||
          decoded.role !== 'waiter'
        ) {
          return socket.emit('socket:error', {
            error: 'Access denied',
          });
        }

        socket.join(`waiter:${restaurantId}`);

        console.log(
          `Socket ${socket.id} joined waiter:${restaurantId}`
        );
      } catch (err) {
        console.error(
          'join:waiter error:',
          err.message
        );

        socket.emit('socket:error', {
          error: 'Invalid staff session',
        });
      }
    });
      } catch (err) {
        console.error(
          'join:kitchen error:',
          err.message
        );

        socket.emit('socket:error', {
          error: 'Invalid staff session',
        });
      }
    });

    // ======================================================
    // JOIN ADMIN ROOM
    // ======================================================

    socket.on('join:admin', (payload) => {
      try {
        const token = payload?.token;
        const restaurantId = Number(
          payload?.restaurantId
        );

        if (!token || !Number.isInteger(restaurantId)) {
          return socket.emit('socket:error', {
            error: 'Invalid admin session',
          });
        }

        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET
        );

        if (
          Number(decoded.restaurantId) !== restaurantId ||
          decoded.role !== 'admin'
        ) {
          return socket.emit('socket:error', {
            error: 'Access denied',
          });
        }

        socket.join(`admin:${restaurantId}`);

        console.log(
          `Socket ${socket.id} joined admin:${restaurantId}`
        );
      } catch (err) {
        console.error(
          'join:admin error:',
          err.message
        );

        socket.emit('socket:error', {
          error: 'Invalid admin session',
        });
      }
    });

    // ======================================================
    // JOIN CUSTOMER TABLE ROOM
    // ======================================================

    socket.on('join:table', async (payload) => {
      try {
        const tableId = Number(
          payload?.tableId
        );

        const sessionToken =
          payload?.sessionToken;

        if (
          !Number.isInteger(tableId) ||
          !sessionToken
        ) {
          return socket.emit('socket:error', {
            error: 'Invalid table session',
          });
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

        console.log(
          `Socket ${socket.id} joined table:${tableId}`
        );
      } catch (err) {
        console.error(
          'join:table error:',
          err
        );

        socket.emit('socket:error', {
          error: 'Unable to join table',
        });
      }
    });

    // ======================================================
    // DISCONNECT
    // ======================================================

    socket.on('disconnect', () => {
      console.log(
        'Socket disconnected:',
        socket.id
      );
    });
  });
}

// ==========================================================
// WAITER REQUEST
// ==========================================================

// New waiter request → Kitchen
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

  ioInstance
    .to(`waiter:${restaurantId}`)
    .emit(
      'waiter:new-request',
      request
    );
}

// Waiter status → Customer + Kitchen + Admin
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

  // Waiters
  ioInstance
    .to(`waiter:${restaurantId}`)
    .emit(
      'waiter:status',
      request
    );

  // Customer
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

// New order → Kitchen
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

// Order status → Customer + Kitchen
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

// Order item status → Customer
function emitItemStatusChange(
  restaurantId,
  order
) {
  if (!ioInstance) return;

  ioInstance
    .to(`table:${order.table_id}`)
    .emit(
      'order:item-status',
      order
    );
}

// Payment update → Customer + Admin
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
