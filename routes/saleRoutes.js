const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  convertReservationToSale,
  createDirectSale,
  addPayment,
  getSales,
  getSale,
} = require('../controllers/saleController');

router.use(protect);

router.route('/')
  .get(getSales)
  .post(authorize('super_admin', 'admin', 'manager'), createDirectSale);

router.route('/:id')
  .get(getSale);

router.post('/from-reservation/:reservationId', authorize('super_admin', 'admin', 'manager'), convertReservationToSale);
router.post('/:id/payments', authorize('super_admin', 'admin', 'manager'), addPayment);

module.exports = router;
