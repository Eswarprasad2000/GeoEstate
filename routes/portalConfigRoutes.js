const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getPortalConfig,
  upsertPortalConfig,
  togglePublishPortal,
  uploadPortalImage,
  updateSection,
  updatePageSeo,
  getPublicPortalConfig,
} = require('../controllers/portalConfigController');

// Public route (no auth) — must be defined BEFORE protect middleware
router.get('/public/:slug', getPublicPortalConfig);

// All routes below require authentication + super_admin
router.use(protect);
router.use(authorize('super_admin'));

router.post('/upload-image', uploadPortalImage);

router.route('/:companyId')
  .get(getPortalConfig)
  .put(upsertPortalConfig);

router.post('/:companyId/publish', togglePublishPortal);

// Per-page, per-section updates
router.patch('/:companyId/pages/:pageKey/sections/:sectionKey', updateSection);
router.patch('/:companyId/pages/:pageKey/seo', updatePageSeo);

module.exports = router;
