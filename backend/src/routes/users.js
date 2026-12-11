// backend/src/routes/users.js
const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
    validateRegister,
    validateLogin,
    validateUpdateProfile,
} = require('../middleware/validate');
const { register, login, me, updateProfile, getOfficers } = require('../controllers/userController');

router.post('/register', ...validateRegister, register);
router.post('/login', ...validateLogin, login);
router.get('/me', authMiddleware, me);
router.put('/me', authMiddleware, ...validateUpdateProfile, updateProfile);
router.get('/officers', authMiddleware, requireRole('admin'), getOfficers);

module.exports = router;
