const express = require('express');
const { login, register, getMe, refreshAccessToken, logout, getUsers, updateUser, deleteUser } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/login', login);
router.post('/refresh-token', refreshAccessToken);
router.post('/logout', protect, logout);
router.post('/register', protect, authorize('super_admin', 'admin', 'manager'), register);
router.get('/me', protect, getMe);

// User management
router.get('/users', protect, authorize('super_admin', 'admin', 'manager'), getUsers);
router.put('/users/:id', protect, authorize('super_admin'), updateUser);
router.delete('/users/:id', protect, authorize('super_admin'), deleteUser);

module.exports = router;
