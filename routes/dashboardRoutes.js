const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getDashboardStats,
  getSalesPerformance,
  getRevenueReport,
} = require('../controllers/dashboardController');

router.use(protect);

router.get('/', getDashboardStats);
router.get('/sales-performance', authorize('super_admin', 'admin', 'manager'), getSalesPerformance);
router.get('/revenue', authorize('super_admin', 'admin'), getRevenueReport);

module.exports = router;
