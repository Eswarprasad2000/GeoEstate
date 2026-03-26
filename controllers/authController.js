const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateAccessToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE, // 15m
  });
};

const generateRefreshToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE, // 7d
  });
};

// Build user response payload
const buildUserPayload = (user) => {
  const payload = {
    _id: user._id,
    email: user.email,
    name: user.name,
    role: user.role,
    initials: user.initials,
  };

  if (user.role === 'sales') {
    payload.companies = user.companies || [];
  } else if (user.role === 'admin' || user.role === 'manager') {
    payload.company = user.company || null;
  }

  return payload;
};

// @desc    Login user
// @route   POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please provide email and password' });
  }

  try {
    const user = await User.findOne({ email })
      .select('+password')
      .populate('company', 'name city state country')
      .populate('companies', 'name city state country');

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Store refresh token in DB
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    res.json({
      ...buildUserPayload(user),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Refresh access token
// @route   POST /api/auth/refresh-token
const refreshAccessToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ message: 'Refresh token is required' });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    const user = await User.findById(decoded.id).select('+refreshToken');

    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const newAccessToken = generateAccessToken(user._id);
    const newRefreshToken = generateRefreshToken(user._id);

    // Rotate refresh token
    user.refreshToken = newRefreshToken;
    await user.save({ validateBeforeSave: false });

    res.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    return res.status(401).json({ message: 'Refresh token expired, please login again' });
  }
};

// @desc    Logout user (invalidate refresh token)
// @route   POST /api/auth/logout
const logout = async (req, res) => {
  try {
    req.user.refreshToken = null;
    await req.user.save({ validateBeforeSave: false });
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Register user (only super_admin can create admin/manager/sales users)
// @route   POST /api/auth/register
const register = async (req, res) => {
  const { name, email, password, role, company, companies } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please provide name, email, and password' });
  }

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const requestingUser = req.user;
    const assignedRole = role || 'sales';

    if (assignedRole === 'super_admin') {
      return res.status(403).json({ message: 'Cannot create super_admin users' });
    }

    if ((assignedRole === 'admin' || assignedRole === 'manager') && requestingUser.role !== 'super_admin') {
      return res.status(403).json({ message: 'Only super_admin can create admin/manager users' });
    }

    // Validate: admin/manager must have exactly one company
    if ((assignedRole === 'admin' || assignedRole === 'manager') && !company) {
      return res.status(400).json({ message: 'Admin/Manager must be assigned to exactly one company' });
    }

    // Validate: sales must have at least one company
    if (assignedRole === 'sales' && (!companies || !companies.length) && !company) {
      return res.status(400).json({ message: 'Sales person must be assigned to at least one company' });
    }

    const userData = {
      name,
      email,
      password,
      role: assignedRole,
    };

    if (assignedRole === 'sales') {
      // Sales: multiple companies. Accept either `companies` array or single `company`
      userData.companies = companies || (company ? [company] : []);
    } else {
      // Admin/Manager: single company
      userData.company = company;
    }

    const user = await User.create(userData);

    const populated = await User.findById(user._id)
      .populate('company', 'name city state country')
      .populate('companies', 'name city state country');

    res.status(201).json(buildUserPayload(populated));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
const getMe = async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate('company', 'name city state country')
    .populate('companies', 'name city state country');

  res.json(buildUserPayload(user));
};

// @desc    Get all users (team members)
// @route   GET /api/auth/users
// @access  Super Admin, Admin, Manager
const getUsers = async (req, res) => {
  try {
    const filter = {};

    // Filter by role
    if (req.query.role) filter.role = req.query.role;

    // Admin/Manager: only see users from their own company
    if (req.user.role === 'admin' || req.user.role === 'manager') {
      const fullUser = await User.findById(req.user._id).select('company');
      if (fullUser?.company) {
        // Show sales users who have this company in their companies array,
        // OR admin/manager users assigned to this company
        filter.$or = [
          { company: fullUser.company },
          { companies: fullUser.company },
        ];
      }
      // Admin/Manager cannot see other admins/managers or super_admin
      if (!req.query.role) {
        filter.role = { $in: ['sales'] };
      }
    }

    // Super admin can filter by company via query param
    if (req.user.role === 'super_admin' && req.query.company) {
      filter.$or = [
        { company: req.query.company },
        { companies: req.query.company },
      ];
    }

    // Exclude super_admin from results
    if (!filter.role) {
      filter.role = { $ne: 'super_admin' };
    }

    const users = await User.find(filter)
      .populate('company', 'name city state country')
      .populate('companies', 'name city state country')
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update a user
// @route   PUT /api/auth/users/:id
// @access  Super Admin
const updateUser = async (req, res) => {
  try {
    const { name, email, role, company, companies } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (role === 'super_admin') {
      return res.status(403).json({ message: 'Cannot assign super_admin role' });
    }

    if (name) user.name = name;
    if (email) user.email = email;
    if (role) user.role = role;

    const effectiveRole = role || user.role;

    if (effectiveRole === 'sales') {
      // Sales: set companies array
      if (companies) user.companies = companies;
      else if (company) user.companies = [company];
      user.company = undefined;
    } else {
      // Admin/Manager: set single company
      if (company) user.company = company;
      user.companies = [];
    }

    await user.save();

    const populated = await User.findById(user._id)
      .populate('company', 'name city state country')
      .populate('companies', 'name city state country');

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a user
// @route   DELETE /api/auth/users/:id
// @access  Super Admin
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'super_admin') {
      return res.status(403).json({ message: 'Cannot delete super_admin' });
    }

    await user.deleteOne();
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { login, register, getMe, refreshAccessToken, logout, getUsers, updateUser, deleteUser };
