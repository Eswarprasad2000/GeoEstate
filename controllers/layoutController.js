const Layout = require('../models/Layout');
const User = require('../models/User');

// Helper: get all company IDs a user has access to
const getUserCompanyIds = async (user) => {
  const fullUser = await User.findById(user._id).select('role company companies');

  if (user.role === 'sales' || fullUser.role === 'sales') {
    if (fullUser?.companies?.length) return fullUser.companies.map(c => c._id || c);
    if (fullUser?.company) return [fullUser.company._id || fullUser.company];
    return [];
  }

  // Admin/Manager
  return fullUser?.company ? [fullUser.company._id || fullUser.company] : [];
};

// Helper: get company filter based on user role
const getCompanyFilter = async (user, queryCompany) => {
  if (user.role === 'super_admin') {
    return queryCompany ? { company: queryCompany } : {};
  }

  const companyIds = await getUserCompanyIds(user);
  if (!companyIds.length) return null;

  // If a specific company is requested, verify user has access to it
  if (queryCompany) {
    const hasAccess = companyIds.some(id => id.toString() === queryCompany.toString());
    if (!hasAccess) return null;
    return { company: queryCompany };
  }

  return { company: { $in: companyIds } };
};

// @desc    Create a new layout
// @route   POST /api/layouts
const createLayout = async (req, res) => {
  try {
    // Determine company: from body (super_admin), or from user's own company
    let company = req.body.company;
    if (!company && req.user.role !== 'super_admin') {
      const fullUser = await User.findById(req.user._id).select('company companies');
      company = fullUser?.company || fullUser?.companies?.[0];
    }

    if (!company) {
      return res.status(400).json({ message: 'Company is required for layout creation' });
    }

    const layout = await Layout.create({
      ...req.body,
      company,
      createdBy: req.user._id,
    });
    res.status(201).json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Get all layouts (scoped by company)
// @route   GET /api/layouts
const getLayouts = async (req, res) => {
  try {
    const companyFilter = await getCompanyFilter(req.user, req.query.company);
    if (companyFilter === null) {
      return res.status(403).json({ message: 'You are not assigned to any company' });
    }

    const filter = { ...companyFilter };
    if (req.query.state) filter.state = req.query.state;
    if (req.query.city) filter.city = req.query.city;
    if (req.query.status) filter.status = req.query.status;

    const layouts = await Layout.find(filter)
      .populate('createdBy', 'name email')
      .populate('company', 'name')
      .sort({ createdAt: -1 });
    res.json(layouts);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get single layout by ID (company-scoped)
// @route   GET /api/layouts/:id
const getLayout = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('company', 'name')
      .populate('country', 'name code');
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    // Non-super_admin can only view their company's layouts
    if (req.user.role !== 'super_admin') {
      const companyIds = await getUserCompanyIds(req.user);
      const layoutCompanyId = (layout.company._id || layout.company).toString();
      if (!companyIds.length || !companyIds.some(id => id.toString() === layoutCompanyId)) {
        return res.status(403).json({ message: 'Not authorized to view this layout' });
      }
    }

    res.json(layout);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update layout (full save — boundary, infrastructure, plots)
// @route   PUT /api/layouts/:id
const updateLayout = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    Object.assign(layout, req.body);
    await layout.save();

    res.json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Delete layout
// @route   DELETE /api/layouts/:id
const deleteLayout = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    await layout.deleteOne();
    res.json({ message: 'Layout deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Add infrastructure item to layout
// @route   POST /api/layouts/:id/infrastructure
const addInfrastructure = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.infrastructure.push(req.body);
    await layout.save();

    res.status(201).json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Add plot to layout
// @route   POST /api/layouts/:id/plots
const addPlot = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.plots.push(req.body);
    await layout.save();

    res.status(201).json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Update plot status (available/reserved/sold)
// @route   PATCH /api/layouts/:layoutId/plots/:plotId
const updatePlot = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    const plot = layout.plots.id(req.params.plotId);
    if (!plot) {
      return res.status(404).json({ message: 'Plot not found' });
    }

    Object.assign(plot, req.body);
    await layout.save();

    res.json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Delete plot from layout
// @route   DELETE /api/layouts/:layoutId/plots/:plotId
const deletePlot = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.plots.pull(req.params.plotId);
    await layout.save();

    res.json(layout);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Add landmark to layout
// @route   POST /api/layouts/:id/landmarks
const addLandmark = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.landmarks.push(req.body);
    await layout.save();
    res.status(201).json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Remove landmark from layout
// @route   DELETE /api/layouts/:layoutId/landmarks/:landmarkId
const deleteLandmark = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.landmarks.pull(req.params.landmarkId);
    await layout.save();
    res.json(layout);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add amenity to layout
// @route   POST /api/layouts/:id/amenities
const addAmenity = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.id);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.amenities.push(req.body);
    await layout.save();
    res.status(201).json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Remove amenity from layout
// @route   DELETE /api/layouts/:layoutId/amenities/:amenityId
const deleteAmenity = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    layout.amenities.pull(req.params.amenityId);
    await layout.save();
    res.json(layout);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Configure plot pricing (base price, premium, discount)
// @route   PATCH /api/layouts/:layoutId/plots/:plotId/pricing
const updatePlotPricing = async (req, res) => {
  try {
    const layout = await Layout.findById(req.params.layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    const plot = layout.plots.id(req.params.plotId);
    if (!plot) {
      return res.status(404).json({ message: 'Plot not found' });
    }

    const { basePrice, premiumPercentage, discountPercentage } = req.body;

    if (basePrice !== undefined) plot.basePrice = basePrice;
    if (premiumPercentage !== undefined) plot.premiumPercentage = premiumPercentage;
    if (discountPercentage !== undefined) plot.discountPercentage = discountPercentage;

    // Calculate final price
    const premium = plot.basePrice * (plot.premiumPercentage / 100);
    const discount = (plot.basePrice + premium) * (plot.discountPercentage / 100);
    plot.finalPrice = plot.basePrice + premium - discount;

    await layout.save();
    res.json(layout);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = {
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
};
