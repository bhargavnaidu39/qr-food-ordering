const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/ordersController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { publicWriteRateLimit } = require('../middleware/rateLimit');

router.post('/', publicWriteRateLimit, ordersController.placeOrder);
router.get('/:orderId', ordersController.getOrderById);
router.get('/:orderId/bill', ordersController.getOrderBill);
router.patch('/:orderId/cancel', publicWriteRateLimit, ordersController.cancelOrder);

router.get('/restaurant/:restaurantId/active', requireAuth, requireRole('admin', 'kitchen'), ordersController.getActiveOrders);
router.patch('/:orderId/status', requireAuth, requireRole('admin', 'kitchen'), ordersController.updateOrderStatus);
router.patch('/items/:orderItemId/status', requireAuth, requireRole('admin', 'kitchen'), ordersController.updateOrderItemStatus);
router.get('/restaurant/:restaurantId/analytics', requireAuth, requireRole('admin'), ordersController.getAnalytics);
router.get('/restaurant/:restaurantId/payments', requireAuth, requireRole('admin'), ordersController.getPendingPayments);
router.get('/restaurant/:restaurantId/paid', requireAuth, requireRole('admin'), ordersController.getPaidOrders);
router.patch('/:orderId/pay', requireAuth, requireRole('admin'), ordersController.markOrderPaid);

module.exports = router;
