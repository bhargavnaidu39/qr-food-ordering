const express = require('express');
const router = express.Router();

const menuController = require('../controllers/menuController');
const { requireAuth, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Public menu
router.get(
  '/restaurant/:restaurantId/public',
  menuController.getPublicMenu
);

// Full menu for admin
router.get(
  '/restaurant/:restaurantId/full',
  requireAuth,
  requireRole('admin'),
  menuController.getFullMenu
);

// Create menu item
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  menuController.createMenuItem
);

// Update menu item
router.patch(
  '/:itemId',
  requireAuth,
  requireRole('admin'),
  menuController.updateMenuItem
);

// Toggle availability
router.patch(
  '/:itemId/toggle-availability',
  requireAuth,
  requireRole('admin'),
  menuController.toggleAvailability
);

// Delete menu item
router.delete(
  '/:itemId',
  requireAuth,
  requireRole('admin'),
  menuController.deleteMenuItem
);

// Upload menu image
router.post(
  '/upload-image',
  requireAuth,
  requireRole('admin'),
  upload.single('image'),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: 'No image uploaded',
      });
    }

    res.json({
      imageUrl: `/uploads/menu/${req.file.filename}`,
    });
  }
);

module.exports = router;