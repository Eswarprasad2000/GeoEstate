const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Customer name is required'],
    trim: true,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
  },
  phone: {
    type: String,
    required: [true, 'Customer phone number is required'],
    trim: true,
  },
  alternatePhone: {
    type: String,
    trim: true,
  },
  address: {
    type: String,
    trim: true,
  },
  idType: {
    type: String,
    enum: ['aadhaar', 'pan', 'passport', 'driving_license', 'voter_id', 'other'],
  },
  idNumber: {
    type: String,
    trim: true,
  },
  notes: {
    type: String,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('Customer', customerSchema);
