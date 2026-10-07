const express = require('express');

const router = express.Router();

const reportController = require('../controllers/reportcontroller');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

// ==================================================
// ADMIN REPORT
// ==================================================

router.get(
  '/restaurant/:restaurantId',
  requireAuth,
  requireRole('admin'),
  reportController.downloadRestaurantReport
);

module.exports = router;
