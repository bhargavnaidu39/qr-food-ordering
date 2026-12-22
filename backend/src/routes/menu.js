const express = require('express');
const router = express.Router();
const menuController = require('../controllers/menuController');
const { requireAuth, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { publicWriteRateLimit } = require('../middleware/rateLimit');

router.get('/restaurant/:restaurantId/public', menuController.getPublicMenu);
router.get('/restaurant/:restaurantId/full', requireAuth, requireRole('admin'), menuController.getFullMenu);
router.post('/', requireAuth, requireRole('admin'), menuController.createMenuItem);
router.patch('/:itemId', requireAuth, requireRole('admin'), menuController.updateMenuItem);
router.patch('/:itemId/toggle-availability', requireAuth, requireRole('admin'), menuController.toggleAvailability);
router.delete('/:itemId', requireAuth, requireRole('admin'), menuController.deleteMenuItem);
router.post(
  '/upload-image',
  requireAuth,
  requireRole('admin'),
  publicWriteRateLimit,
  upload.single('image'),
  upload.validateImageContent,
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
    return res.json({ imageUrl: `/uploads/menu/${req.file.filename}` });
  }
);

module.exports = router;
