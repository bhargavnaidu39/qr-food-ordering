const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { loginRateLimit, setupRateLimit } = require('../middleware/rateLimit');

router.post('/login', loginRateLimit, authController.login);
router.post('/register', requireAuth, requireRole('admin'), authController.register);
router.post('/setup-initial-admin', setupRateLimit, authController.setupInitialAdmin);

module.exports = router;
