const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createReservation,
  getReservations,
  getReservation,
  cancelReservation,
} = require('../controllers/reservationController');

router.use(protect);

router.route('/')
  .get(getReservations)
  .post(createReservation);

router.route('/:id')
  .get(getReservation);

router.patch('/:id/cancel', authorize('super_admin', 'admin', 'manager'), cancelReservation);

module.exports = router;
