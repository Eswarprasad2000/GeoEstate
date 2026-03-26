const Country = require('../models/Country');

// @desc    Create a country
// @route   POST /api/countries
// @access  Super Admin
const createCountry = async (req, res) => {
  try {
    const { name, code, currency, timezone } = req.body;

    const existing = await Country.findOne({ $or: [{ name }, { code: code?.toUpperCase() }] });
    if (existing) {
      return res.status(400).json({ message: 'Country with this name or code already exists' });
    }

    const country = await Country.create({
      name,
      code,
      currency,
      timezone,
      createdBy: req.user._id,
    });

    res.status(201).json(country);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all countries
// @route   GET /api/countries
// @access  Authenticated
const getCountries = async (req, res) => {
  try {
    const countries = await Country.find().sort({ name: 1 });
    res.json(countries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single country
// @route   GET /api/countries/:id
// @access  Authenticated
const getCountry = async (req, res) => {
  try {
    const country = await Country.findById(req.params.id);
    if (!country) {
      return res.status(404).json({ message: 'Country not found' });
    }
    res.json(country);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a country
// @route   PUT /api/countries/:id
// @access  Super Admin
const updateCountry = async (req, res) => {
  try {
    const country = await Country.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!country) {
      return res.status(404).json({ message: 'Country not found' });
    }
    res.json(country);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a country
// @route   DELETE /api/countries/:id
// @access  Super Admin
const deleteCountry = async (req, res) => {
  try {
    const country = await Country.findByIdAndDelete(req.params.id);
    if (!country) {
      return res.status(404).json({ message: 'Country not found' });
    }
    res.json({ message: 'Country deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createCountry, getCountries, getCountry, updateCountry, deleteCountry };
