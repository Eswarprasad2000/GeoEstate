const mongoose = require('mongoose');

const countrySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Country name is required'],
    trim: true,
    unique: true,
  },
  code: {
    type: String,
    required: [true, 'Country code is required'],
    trim: true,
    uppercase: true,
    unique: true,
    minlength: 2,
    maxlength: 3,
  },
  currency: {
    type: String,
    trim: true,
  },
  timezone: {
    type: String,
    trim: true,
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('Country', countrySchema);
