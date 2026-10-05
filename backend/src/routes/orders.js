const express = require('express');

const router = express.Router();

const ordersController = require('../controllers/ordersController');
const { requireAuth } = require('../middleware/auth');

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
  ordersController.getActiveOrders
);

// Update order status
router.patch(
  '/:orderId/status',
  requireAuth,
  ordersController.updateOrderStatus
);

// Update individual item status
router.patch(
  '/items/:orderItemId/status',
  requireAuth,
  ordersController.updateOrderItemStatus
);


// ==================================================
// ADMIN ANALYTICS
// ==================================================

router.get(
  '/restaurant/:restaurantId/analytics',
  requireAuth,
  ordersController.getAnalytics
);


// ==================================================
// PAYMENTS
// ==================================================

// Pending payments
router.get(
  '/restaurant/:restaurantId/payments',
  requireAuth,
  ordersController.getPendingPayments
);

// Paid orders
router.get(
  '/restaurant/:restaurantId/paid',
  requireAuth,
  ordersController.getPaidOrders
);

// Mark order as paid
router.patch(
  '/:orderId/pay',
  requireAuth,
  ordersController.markOrderPaid
);


module.exports = router;