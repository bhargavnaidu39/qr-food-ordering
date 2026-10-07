const express = require('express');

const router = express.Router();

const categoryController = require('../controllers/categoryController');
const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

// Get restaurant categories
router.get(
  '/restaurant/:restaurantId',
  requireAuth,
  requireRole('admin'),
  categoryController.getCategories
);

// Create category
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  categoryController.createCategory
);

// Update category
router.patch(
  '/:categoryId',
  requireAuth,
  requireRole('admin'),
  categoryController.updateCategory
);

module.exports = router;