const express = require('express');
const router = express.Router();

const {
  callWaiter,
  getWaiterRequests,
  getActiveWaiterRequest,
  updateWaiterRequestStatus,
} = require('../controllers/waiterController');

router.post('/', callWaiter);

router.get(
  '/restaurant/:restaurantId',
  getWaiterRequests
);

router.get(
  '/table/:tableId/active',
  getActiveWaiterRequest
);

router.patch(
  '/:requestId/status',
  updateWaiterRequestStatus
);

module.exports = router;