const express = require('express');
const router = express.Router();

const { publicReadRateLimit } = require('../middleware/rateLimit');

const tablesController =
  require('../controllers/tablesController');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');


// ==========================================
// CREATE TABLE
// ==========================================

router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  tablesController.createTable
);


// ==========================================
// LIST TABLES
// ==========================================

router.get(
  '/restaurant/:restaurantId',
  requireAuth,
  requireRole('admin'),
  tablesController.listTables
);


// ==========================================
// TOGGLE ACTIVE / INACTIVE
// ==========================================

router.patch(
  '/:tableId/toggle-status',
  requireAuth,
  requireRole('admin'),
  tablesController.toggleTableStatus
);


// ==========================================
// RESOLVE QR TOKEN
// PUBLIC
// ==========================================

router.get(
  '/resolve/:token',
  publicReadRateLimit,
  tablesController.resolveTableByToken
);


module.exports = router;