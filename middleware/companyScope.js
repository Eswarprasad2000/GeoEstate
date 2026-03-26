const User = require('../models/User');

/**
 * Middleware that attaches the user's company to req.companyScope
 * - super_admin: sees all (no filter) unless ?company= is passed
 * - others: scoped to their own company
 */
const companyScope = async (req, res, next) => {
  try {
    if (req.user.role === 'super_admin') {
      // Super admin can optionally filter by company via query param
      req.companyScope = req.query.company ? { company: req.query.company } : {};
    } else {
      // Load user with company populated
      const user = await User.findById(req.user._id).select('company');
      if (!user || !user.company) {
        return res.status(403).json({ message: 'You are not assigned to any company' });
      }
      req.companyScope = { company: user.company };
      req.userCompany = user.company;
    }
    next();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { companyScope };
