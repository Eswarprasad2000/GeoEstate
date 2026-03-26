const Company = require('../models/Company');

// @desc    Create a company (super admin pins on map)
// @route   POST /api/companies
// @access  Super Admin
const createCompany = async (req, res) => {
  try {
    const { name, email, phone, location, address, city, state, country, logo, website, description } = req.body;

    if (!location || !location.coordinates || location.coordinates.length !== 2) {
      return res.status(400).json({ message: 'Please pin the company location on the map' });
    }

    const company = await Company.create({
      name,
      email,
      phone,
      location: {
        type: 'Point',
        coordinates: location.coordinates, // [lng, lat]
      },
      address,
      city,
      state,
      country,
      logo,
      website,
      description,
      createdBy: req.user._id,
    });

    res.status(201).json(company);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all companies
// @route   GET /api/companies
// @access  Authenticated
const getCompanies = async (req, res) => {
  try {
    const filter = {};
    if (req.query.country) filter.country = new RegExp(req.query.country, 'i');
    if (req.query.state) filter.state = new RegExp(req.query.state, 'i');
    if (req.query.city) filter.city = new RegExp(req.query.city, 'i');
    if (req.query.status) filter.status = req.query.status;

    const companies = await Company.find(filter).sort({ name: 1 });
    res.json(companies);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single company
// @route   GET /api/companies/:id
// @access  Authenticated
const getCompany = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    res.json(company);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a company
// @route   PUT /api/companies/:id
// @access  Super Admin
const updateCompany = async (req, res) => {
  try {
    const { location, ...rest } = req.body;

    const updateData = { ...rest };
    if (location && location.coordinates && location.coordinates.length === 2) {
      updateData.location = {
        type: 'Point',
        coordinates: location.coordinates,
      };
    }

    const company = await Company.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    res.json(company);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a company
// @route   DELETE /api/companies/:id
// @access  Super Admin
const deleteCompany = async (req, res) => {
  try {
    const company = await Company.findByIdAndDelete(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    res.json({ message: 'Company deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createCompany, getCompanies, getCompany, updateCompany, deleteCompany };
