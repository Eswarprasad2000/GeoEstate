const PortalConfig = require('../models/PortalConfig');
const Company = require('../models/Company');

// @desc    Get portal config for a company
// @route   GET /api/portal-config/:companyId
// @access  Private (super_admin)
const getPortalConfig = async (req, res) => {
  try {
    const config = await PortalConfig.findOne({ company: req.params.companyId });
    if (!config) {
      return res.json(null);
    }
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create or update portal config
// @route   PUT /api/portal-config/:companyId
// @access  Private (super_admin)
const upsertPortalConfig = async (req, res) => {
  try {
    const { companyId } = req.params;

    // Verify company exists
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    // Generate slug from company name if not set
    const slug = company.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    // If pages is sent, deep-merge with existing pages to avoid overwriting
    // other pages when only one page is being updated
    let updateData = { ...req.body, company: companyId, slug, updatedBy: req.user._id };

    if (req.body.pages) {
      const existing = await PortalConfig.findOne({ company: companyId }).lean();
      if (existing?.pages) {
        // Deep merge: existing pages as base, incoming pages as overrides
        const mergedPages = { ...existing.pages };
        for (const [pageKey, pageData] of Object.entries(req.body.pages)) {
          if (!mergedPages[pageKey]) {
            mergedPages[pageKey] = pageData;
          } else {
            mergedPages[pageKey] = {
              ...mergedPages[pageKey],
              ...pageData,
              sections: {
                ...mergedPages[pageKey]?.sections,
                ...pageData?.sections,
              },
            };
          }
        }
        updateData.pages = mergedPages;
      }
    }

    const config = await PortalConfig.findOneAndUpdate(
      { company: companyId },
      updateData,
      { new: true, upsert: true, runValidators: true }
    );

    // Mark pages as modified since it's a Mixed type
    if (req.body.pages) {
      config.markModified('pages');
      await config.save();
    }

    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle publish status
// @route   POST /api/portal-config/:companyId/publish
// @access  Private (super_admin)
const togglePublishPortal = async (req, res) => {
  try {
    const config = await PortalConfig.findOne({ company: req.params.companyId });
    if (!config) {
      return res.status(404).json({ message: 'No portal config found. Save a draft first.' });
    }

    config.isPublished = !config.isPublished;
    config.updatedBy = req.user._id;
    await config.save();

    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Upload portal image (logo, favicon, hero bg, etc.)
// @route   POST /api/portal-config/upload-image
// @access  Private (super_admin)
const uploadPortalImage = async (req, res) => {
  try {
    // For now, accept base64 data URL from the request body
    const { image } = req.body;
    if (!image) {
      return res.status(400).json({ message: 'No image provided' });
    }
    // In production, upload to S3/Cloudinary and return the URL
    // For now, return the data URL back
    res.json({ url: image });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a specific section within a page
// @route   PATCH /api/portal-config/:companyId/pages/:pageKey/sections/:sectionKey
// @access  Private (super_admin)
const updateSection = async (req, res) => {
  try {
    const { companyId, pageKey, sectionKey } = req.params;
    const updatePath = `pages.${pageKey}.sections.${sectionKey}`;

    // Build $set fields for granular merge
    const setFields = { updatedBy: req.user._id };
    for (const [key, value] of Object.entries(req.body)) {
      setFields[`${updatePath}.${key}`] = value;
    }

    const config = await PortalConfig.findOneAndUpdate(
      { company: companyId },
      { $set: setFields },
      { new: true, upsert: true }
    );

    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update page-level SEO
// @route   PATCH /api/portal-config/:companyId/pages/:pageKey/seo
// @access  Private (super_admin)
const updatePageSeo = async (req, res) => {
  try {
    const { companyId, pageKey } = req.params;

    const setFields = { updatedBy: req.user._id };
    for (const [key, value] of Object.entries(req.body)) {
      setFields[`pages.${pageKey}.seo.${key}`] = value;
    }

    const config = await PortalConfig.findOneAndUpdate(
      { company: companyId },
      { $set: setFields },
      { new: true, upsert: true }
    );

    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get public portal config by slug (no auth)
// @route   GET /api/portal-config/public/:slug
// @access  Public
const getPublicPortalConfig = async (req, res) => {
  try {
    const config = await PortalConfig.findOne({
      slug: req.params.slug,
      isPublished: true,
    }).populate('company', 'name city state');

    if (!config) {
      return res.status(404).json({ message: 'Portal not found or not published' });
    }

    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getPortalConfig,
  upsertPortalConfig,
  togglePublishPortal,
  uploadPortalImage,
  updateSection,
  updatePageSeo,
  getPublicPortalConfig,
};
