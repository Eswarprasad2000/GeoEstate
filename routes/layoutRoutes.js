const express = require('express');
const {
  createLayout,
  getLayouts,
  getLayout,
  updateLayout,
  deleteLayout,
  addInfrastructure,
  addPlot,
  updatePlot,
  deletePlot,
  addLandmark,
  deleteLandmark,
  addAmenity,
  deleteAmenity,
  updatePlotPricing,
} = require('../controllers/layoutController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Layout CRUD — super_admin only for create/update/delete
router.get('/', getLayouts);
router.get('/:id', getLayout);
router.post('/', authorize('super_admin'), createLayout);
router.put('/:id', authorize('super_admin', 'admin', 'manager'), updateLayout);
router.delete('/:id', authorize('super_admin'), deleteLayout);

// Infrastructure — super_admin only
router.post('/:id/infrastructure', authorize('super_admin'), addInfrastructure);

// Landmarks & Amenities — super_admin and admin/manager
router.post('/:id/landmarks', authorize('super_admin', 'admin', 'manager'), addLandmark);
router.delete('/:layoutId/landmarks/:landmarkId', authorize('super_admin', 'admin', 'manager'), deleteLandmark);
router.post('/:id/amenities', authorize('super_admin', 'admin', 'manager'), addAmenity);
router.delete('/:layoutId/amenities/:amenityId', authorize('super_admin', 'admin', 'manager'), deleteAmenity);

// Plots — super_admin for add/delete, admin/manager can update
router.post('/:id/plots', authorize('super_admin'), addPlot);
router.patch('/:layoutId/plots/:plotId', authorize('super_admin', 'admin', 'manager'), updatePlot);
router.patch('/:layoutId/plots/:plotId/pricing', authorize('super_admin'), updatePlotPricing);
router.delete('/:layoutId/plots/:plotId', authorize('super_admin'), deletePlot);

module.exports = router;
