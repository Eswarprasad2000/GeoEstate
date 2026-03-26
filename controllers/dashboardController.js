const Layout = require('../models/Layout');
const Reservation = require('../models/Reservation');
const Sale = require('../models/Sale');
const User = require('../models/User');

// Helper: get all company IDs a user has access to
const getUserCompanyIds = async (user) => {
  const fullUser = await User.findById(user._id).select('role company companies');
  if (user.role === 'sales' || fullUser.role === 'sales') {
    if (fullUser?.companies?.length) return fullUser.companies.map(c => c._id || c);
    if (fullUser?.company) return [fullUser.company._id || fullUser.company];
    return [];
  }
  return fullUser?.company ? [fullUser.company._id || fullUser.company] : [];
};

// Helper: get company-scoped layout IDs (supports optional company filter)
const getCompanyLayoutIds = async (user, queryCompany) => {
  if (user.role === 'super_admin') {
    if (!queryCompany) return null; // null means no filter
    const layouts = await Layout.find({ company: queryCompany }).select('_id');
    return layouts.map((l) => l._id);
  }

  const companyIds = await getUserCompanyIds(user);
  if (!companyIds.length) return [];

  // If specific company requested, verify access
  let filterIds = companyIds;
  if (queryCompany) {
    const hasAccess = companyIds.some(id => id.toString() === queryCompany.toString());
    if (!hasAccess) return [];
    filterIds = [queryCompany];
  }

  const layouts = await Layout.find({ company: { $in: filterIds } }).select('_id');
  return layouts.map((l) => l._id);
};

// @desc    Get dashboard stats (role-based, company-scoped)
// @route   GET /api/dashboard
// @access  Authenticated
const getDashboardStats = async (req, res) => {
  try {
    const { role, _id: userId } = req.user;

    // --- Company-scoped layout filter (supports ?company= for sales users) ---
    const layoutIds = await getCompanyLayoutIds(req.user, req.query.company);
    const layoutFilter = layoutIds ? { _id: { $in: layoutIds } } : {};

    // --- Layout & Plot Stats ---
    const layouts = await Layout.find(layoutFilter);
    const totalLayouts = layouts.length;

    let totalPlots = 0;
    let availablePlots = 0;
    let reservedPlots = 0;
    let soldPlots = 0;

    layouts.forEach((layout) => {
      layout.plots.forEach((plot) => {
        totalPlots++;
        if (plot.status === 'available') availablePlots++;
        else if (plot.status === 'reserved') reservedPlots++;
        else if (plot.status === 'sold') soldPlots++;
      });
    });

    const plotStats = { totalPlots, availablePlots, reservedPlots, soldPlots };

    // --- Reservation & Sales Filters (scoped by company + role) ---
    const reservationFilter = {};
    const saleFilter = {};

    if (role === 'sales') {
      reservationFilter.salesPerson = userId;
      saleFilter.salesPerson = userId;
    }

    if (layoutIds) {
      reservationFilter.layout = { $in: layoutIds };
      saleFilter.layout = { $in: layoutIds };
    }

    // --- Reservation Stats ---
    const activeReservations = await Reservation.countDocuments({ ...reservationFilter, status: 'active' });
    const totalReservations = await Reservation.countDocuments(reservationFilter);

    // --- Sales Stats ---
    const sales = await Sale.find(saleFilter);
    const totalSales = sales.length;
    const completedSales = sales.filter((s) => s.status === 'completed').length;
    const pendingSales = sales.filter((s) => s.status === 'pending_payment').length;
    const totalRevenue = sales.reduce((sum, s) => sum + s.totalPaid, 0);
    const pendingRevenue = sales.reduce((sum, s) => sum + s.balanceAmount, 0);

    const response = {
      layouts: { totalLayouts },
      plots: plotStats,
      reservations: { totalReservations, activeReservations },
      sales: { totalSales, completedSales, pendingSales, totalRevenue, pendingRevenue },
    };

    // Super admin gets extra team stats
    if (role === 'super_admin') {
      const teamStats = await User.aggregate([
        { $match: { role: { $in: ['admin', 'manager', 'sales'] } } },
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]);

      response.team = {};
      teamStats.forEach((t) => {
        response.team[t._id] = t.count;
      });
    }

    // Sales person gets their own recent activity
    if (role === 'sales') {
      const recentReservations = await Reservation.find({ salesPerson: userId })
        .populate('customer', 'name phone')
        .populate('layout', 'name')
        .sort({ createdAt: -1 })
        .limit(5);

      const recentSales = await Sale.find({ salesPerson: userId })
        .populate('customer', 'name phone')
        .populate('layout', 'name')
        .sort({ createdAt: -1 })
        .limit(5);

      response.recentActivity = {
        reservations: recentReservations,
        sales: recentSales,
      };
    }

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get sales performance report (company-scoped)
// @route   GET /api/dashboard/sales-performance
// @access  Super Admin, Admin, Manager
const getSalesPerformance = async (req, res) => {
  try {
    // Get sales persons scoped to same company
    const spFilter = { role: 'sales' };
    if (req.user.role !== 'super_admin') {
      const fullUser = await User.findById(req.user._id).select('company');
      if (fullUser?.company) {
        // Find sales users who have this company in their companies array
        spFilter.companies = fullUser.company;
      }
    }

    const salesPersons = await User.find(spFilter).select('name email initials');

    const performance = await Promise.all(
      salesPersons.map(async (sp) => {
        const reservations = await Reservation.countDocuments({ salesPerson: sp._id });
        const activeReservations = await Reservation.countDocuments({ salesPerson: sp._id, status: 'active' });
        const sales = await Sale.find({ salesPerson: sp._id });
        const totalSales = sales.length;
        const revenue = sales.reduce((sum, s) => sum + s.totalPaid, 0);

        return {
          salesPerson: { _id: sp._id, name: sp.name, email: sp.email, initials: sp.initials },
          reservations,
          activeReservations,
          totalSales,
          revenue,
        };
      })
    );

    res.json(performance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get revenue report (company-scoped)
// @route   GET /api/dashboard/revenue
// @access  Super Admin, Admin
const getRevenueReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = {};

    // Company scope
    const layoutIds = await getCompanyLayoutIds(req.user);
    if (layoutIds) {
      filter.layout = { $in: layoutIds };
    }

    if (startDate || endDate) {
      filter.saleDate = {};
      if (startDate) filter.saleDate.$gte = new Date(startDate);
      if (endDate) filter.saleDate.$lte = new Date(endDate);
    }

    const sales = await Sale.find(filter)
      .populate('layout', 'name city state')
      .populate('salesPerson', 'name')
      .sort({ saleDate: -1 });

    const totalRevenue = sales.reduce((sum, s) => sum + s.totalPaid, 0);
    const totalPending = sales.reduce((sum, s) => sum + s.balanceAmount, 0);
    const totalValue = sales.reduce((sum, s) => sum + s.totalPrice, 0);

    // Revenue by layout
    const byLayout = {};
    sales.forEach((s) => {
      const layoutName = s.layout?.name || 'Unknown';
      if (!byLayout[layoutName]) {
        byLayout[layoutName] = { revenue: 0, sales: 0 };
      }
      byLayout[layoutName].revenue += s.totalPaid;
      byLayout[layoutName].sales += 1;
    });

    res.json({
      summary: { totalRevenue, totalPending, totalValue, totalSales: sales.length },
      byLayout,
      sales,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getDashboardStats, getSalesPerformance, getRevenueReport };
