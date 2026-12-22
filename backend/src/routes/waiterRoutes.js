const express = require('express');
const router = express.Router();
const {
  callWaiter,
  getWaiterRequests,
  getActiveWaiterRequest,
  updateWaiterRequestStatus,
} = require('../controllers/waiterController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { publicWriteRateLimit } = require('../middleware/rateLimit');

router.post('/', publicWriteRateLimit, callWaiter);
router.get('/restaurant/:restaurantId', requireAuth, requireRole('admin', 'waiter'), getWaiterRequests);
router.get('/table/:tableId/active', getActiveWaiterRequest);
router.patch('/:requestId/status', requireAuth, requireRole('admin', 'waiter'), updateWaiterRequestStatus);

module.exports = router;
