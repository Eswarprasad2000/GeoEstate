const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createCountry,
  getCountries,
  getCountry,
  updateCountry,
  deleteCountry,
} = require('../controllers/countryController');

router.use(protect);

router.route('/')
  .get(getCountries)
  .post(authorize('super_admin'), createCountry);

router.route('/:id')
  .get(getCountry)
  .put(authorize('super_admin'), updateCountry)
  .delete(authorize('super_admin'), deleteCountry);

module.exports = router;
