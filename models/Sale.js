const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  amount: {
    type: Number,
    required: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
  method: {
    type: String,
    enum: ['cash', 'bank_transfer', 'cheque', 'upi', 'card', 'other'],
    default: 'cash',
  },
  reference: {
    type: String,
    trim: true,
  },
  notes: {
    type: String,
  },
});

const saleSchema = new mongoose.Schema({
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
  reservation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Reservation',
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  payments: [paymentSchema],
  totalPaid: {
    type: Number,
    default: 0,
  },
  balanceAmount: {
    type: Number,
    default: 0,
  },
  saleDate: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ['pending_payment', 'completed'],
    default: 'pending_payment',
  },
  salesPerson: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, { timestamps: true });

module.exports = mongoose.model('Sale', saleSchema);
