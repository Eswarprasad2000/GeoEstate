const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createCompany,
  getCompanies,
  getCompany,
  updateCompany,
  deleteCompany,
} = require('../controllers/companyController');

router.use(protect);

router.route('/')
  .get(getCompanies)
  .post(authorize('super_admin'), createCompany);

router.route('/:id')
  .get(getCompany)
  .put(authorize('super_admin'), updateCompany)
  .delete(authorize('super_admin'), deleteCompany);

module.exports = router;
