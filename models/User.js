const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please add a valid email'],
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false,
  },
  role: {
    type: String,
    enum: ['super_admin', 'admin', 'manager', 'sales'],
    default: 'sales',
  },
  // Admin/Manager: belongs to exactly ONE company
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
  },
  // Sales: can belong to MULTIPLE companies
  companies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
  }],
  initials: {
    type: String,
  },
  refreshToken: {
    type: String,
    select: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Generate initials from name before saving
userSchema.pre('save', function () {
  if (this.isModified('name')) {
    const parts = this.name.trim().split(/\s+/);
    const first = parts[0]?.[0] || '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    this.initials = (first + last).toUpperCase();
  }
});

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare entered password with hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Virtual: get all company IDs this user has access to
userSchema.methods.getCompanyIds = function () {
  if (this.role === 'super_admin') return null; // null = all companies
  if (this.role === 'sales') {
    // Prefer companies array; fall back to singular company field for data consistency
    if (this.companies?.length) return this.companies.map(c => c._id || c);
    if (this.company) return [this.company._id || this.company];
    return [];
  }
  // admin/manager
  return this.company ? [this.company._id || this.company] : [];
};

module.exports = mongoose.model('User', userSchema);
