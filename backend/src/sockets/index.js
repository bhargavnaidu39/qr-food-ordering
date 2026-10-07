let ioInstance = null;

// ==========================================================
// INITIALIZE SOCKET.IO
// ==========================================================

function initSockets(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log(
      'Socket connected:',
      socket.id
    );

    // ======================================================
    // KITCHEN ROOM
    // ======================================================

    socket.on(
      'join:kitchen',
      (restaurantId) => {
        socket.join(
          `kitchen:${restaurantId}`
        );

        console.log(
          `Socket ${socket.id} joined kitchen:${restaurantId}`
        );
      }
    );

    // ======================================================
    // CUSTOMER TABLE ROOM
    // ======================================================

    socket.on(
      'join:table',
      (tableId) => {
        socket.join(
          `table:${tableId}`
        );

        console.log(
          `Socket ${socket.id} joined table:${tableId}`
        );
      }
    );

    // ======================================================
    // ADMIN ROOM
    // ======================================================

    socket.on(
      'join:admin',
      (restaurantId) => {
        socket.join(
          `admin:${restaurantId}`
        );

        console.log(
          `Socket ${socket.id} joined admin:${restaurantId}`
        );
      }
    );

    // ======================================================
    // DISCONNECT
    // ======================================================

    socket.on(
      'disconnect',
      () => {
        console.log(
          'Socket disconnected:',
          socket.id
        );
      }
    );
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
