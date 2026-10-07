const express = require('express');
const router = express.Router();

const {
  callWaiter,
  getWaiterRequests,
  getActiveWaiterRequest,
  updateWaiterRequestStatus,
} = require('../controllers/waiterController');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

// Customer
router.post(
  '/',
  callWaiter
);

// Staff
router.get(
  '/restaurant/:restaurantId',
  requireAuth,
  requireRole('admin', 'kitchen', 'waiter'),
  getWaiterRequests
);

// Customer
router.get(
  '/table/:tableId/active',
  getActiveWaiterRequest
);

// Staff
router.patch(
  '/:requestId/status',
  requireAuth,
  requireRole('admin', 'kitchen', 'waiter'),
  updateWaiterRequestStatus
);

module.exports = router;
