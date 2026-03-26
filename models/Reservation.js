const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  layout: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Layout',
    required: true,
  },
  plotId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  plotNumber: {
    type: String,
    required: true,
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
  },
  advanceAmount: {
    type: Number,
    required: [true, 'Advance amount is required'],
    min: 0,
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  balanceAmount: {
    type: Number,
    required: true,
  },
  reservationDate: {
    type: Date,
    default: Date.now,
  },
  notes: {
    type: String,
  },
  status: {
    type: String,
    enum: ['active', 'converted', 'cancelled'],
    default: 'active',
  },
  salesPerson: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('Reservation', reservationSchema);
