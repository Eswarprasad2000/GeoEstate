const Reservation = require('../models/Reservation');
const Layout = require('../models/Layout');
const Customer = require('../models/Customer');
const User = require('../models/User');

// @desc    Create a reservation (sales person reserves a plot for a customer)
// @route   POST /api/reservations
// @access  All authenticated users
const createReservation = async (req, res) => {
  try {
    const { layoutId, plotId, customerName, customerPhone, customerEmail, customerAddress, advanceAmount, notes } = req.body;

    // Validate layout and plot
    const layout = await Layout.findById(layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    const plot = layout.plots.id(plotId);
    if (!plot) {
      return res.status(404).json({ message: 'Plot not found' });
    }

    if (plot.status !== 'available') {
      return res.status(400).json({ message: `Plot is already ${plot.status}` });
    }

    // Create or find customer
    let customer = await Customer.findOne({ phone: customerPhone });
    if (!customer) {
      customer = await Customer.create({
        name: customerName,
        phone: customerPhone,
        email: customerEmail,
        address: customerAddress,
        createdBy: req.user._id,
      });
    }

    const totalPrice = plot.finalPrice || plot.basePrice || 0;

    // Create reservation
    const reservation = await Reservation.create({
      layout: layoutId,
      plotId: plot._id,
      plotNumber: plot.plotNumber,
      customer: customer._id,
      advanceAmount: advanceAmount || 0,
      totalPrice,
      balanceAmount: totalPrice - (advanceAmount || 0),
      notes,
      salesPerson: req.user._id,
    });

    // Update plot status to reserved
    plot.status = 'reserved';
    await layout.save();

    const populated = await reservation.populate([
      { path: 'customer', select: 'name phone email' },
      { path: 'salesPerson', select: 'name email' },
      { path: 'layout', select: 'name' },
    ]);

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all reservations
// @route   GET /api/reservations
// @access  Authenticated
const getReservations = async (req, res) => {
  try {
    const filter = {};

    // Sales persons only see their own reservations
    if (req.user.role === 'sales') {
      filter.salesPerson = req.user._id;
    }

    // Scope by company (supports ?company= filter for multi-company sales users)
    if (req.user.role !== 'super_admin') {
      const fullUser = await User.findById(req.user._id).select('role company companies');
      let companyIds = fullUser.getCompanyIds();

      // If specific company requested, verify access and narrow scope
      if (req.query.company && companyIds?.length) {
        const hasAccess = companyIds.some(id => id.toString() === req.query.company);
        companyIds = hasAccess ? [req.query.company] : companyIds;
      }

      if (companyIds && companyIds.length) {
        const companyLayouts = await Layout.find({ company: { $in: companyIds } }).select('_id');
        filter.layout = { $in: companyLayouts.map((l) => l._id) };
      }
    }

    if (req.query.status) filter.status = req.query.status;
    if (req.query.layout) filter.layout = req.query.layout;

    const reservations = await Reservation.find(filter)
      .populate('customer', 'name phone email')
      .populate('salesPerson', 'name email')
      .populate('layout', 'name city state company')
      .sort({ createdAt: -1 });

    res.json(reservations);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single reservation
// @route   GET /api/reservations/:id
// @access  Authenticated
const getReservation = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id)
      .populate('customer')
      .populate('salesPerson', 'name email')
      .populate('layout', 'name city state');

    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    // Sales persons can only view their own
    if (req.user.role === 'sales' && reservation.salesPerson._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this reservation' });
    }

    res.json(reservation);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Cancel reservation
// @route   PATCH /api/reservations/:id/cancel
// @access  Super Admin, Admin, Manager
const cancelReservation = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    if (reservation.status !== 'active') {
      return res.status(400).json({ message: `Cannot cancel a ${reservation.status} reservation` });
    }

    // Update reservation status
    reservation.status = 'cancelled';
    await reservation.save();

    // Release the plot
    const layout = await Layout.findById(reservation.layout);
    if (layout) {
      const plot = layout.plots.id(reservation.plotId);
      if (plot) {
        plot.status = 'available';
        await layout.save();
      }
    }

    res.json({ message: 'Reservation cancelled', reservation });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createReservation, getReservations, getReservation, cancelReservation };
