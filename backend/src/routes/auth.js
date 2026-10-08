const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.post('/login', authController.login);
router.post('/register', requireAuth, requireRole('admin'), authController.register);
router.post('/setup-initial-admin', authController.setupInitialAdmin);

module.exports = router;
