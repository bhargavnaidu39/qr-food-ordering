const express = require('express');

const router = express.Router();

const ordersController = require('../controllers/ordersController');
const { requireAuth, requireRole } = require('../middleware/auth');

// ==================================================
// CUSTOMER ROUTES
// ==================================================

// Place order
router.post(
  '/',
  ordersController.placeOrder
);

// Get order
router.get(
  '/:orderId',
  ordersController.getOrderById
);

// Get bill
router.get(
  '/:orderId/bill',
  ordersController.getOrderBill
);

// Cancel order
router.patch(
  '/:orderId/cancel',
  ordersController.cancelOrder
);


// ==================================================
// STAFF / KITCHEN ROUTES
// ==================================================

// Get active orders
router.get(
  '/restaurant/:restaurantId/active',
  requireAuth,
  requireRole('admin', 'kitchen'),
  ordersController.getActiveOrders
);

// Update order status
router.patch(
  '/:orderId/status',
  requireAuth,
  requireRole('admin', 'kitchen'),
  ordersController.updateOrderStatus
);

// Update individual item status
router.patch(
  '/items/:orderItemId/status',
  requireAuth,
  requireRole('admin', 'kitchen'),
  ordersController.updateOrderItemStatus
);


// ==================================================
// ADMIN ANALYTICS
// ==================================================

router.get(
  '/restaurant/:restaurantId/analytics',
  requireAuth,
  requireRole('admin'),
  ordersController.getAnalytics
);


// ==================================================
// PAYMENTS
// ==================================================

// Pending payments
router.get(
  '/restaurant/:restaurantId/payments',
  requireAuth,
  requireRole('admin'),
  ordersController.getPendingPayments
);

// Paid orders
router.get(
  '/restaurant/:restaurantId/paid',
  requireAuth,
  requireRole('admin'),
  ordersController.getPaidOrders
);

// Mark order as paid
router.patch(
  '/:orderId/pay',
  requireAuth,
  requireRole('admin'),
  ordersController.markOrderPaid
);


module.exports = router;