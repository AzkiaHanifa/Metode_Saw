const express = require('express');
const { login, logout, sessionInfo, changePassword, csrfToken } = require('../controllers/authController');
const { requireAuth, csrfProtection } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// Token CSRF untuk form publik (tanpa login).
router.get('/csrf', csrfToken);
router.post('/login', loginLimiter, login);
router.get('/session', requireAuth, sessionInfo);
router.post('/logout', requireAuth, csrfProtection, logout);
router.post('/change-password', requireAuth, csrfProtection, changePassword);

module.exports = router;
