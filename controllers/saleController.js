const Sale = require('../models/Sale');
const Reservation = require('../models/Reservation');
const Layout = require('../models/Layout');
const User = require('../models/User');

// @desc    Convert reservation to sale
// @route   POST /api/sales/from-reservation/:reservationId
// @access  Super Admin, Admin, Manager
const convertReservationToSale = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.reservationId);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    if (reservation.status !== 'active') {
      return res.status(400).json({ message: `Cannot convert a ${reservation.status} reservation` });
    }

    // Create sale with advance as first payment
    const payments = [];
    if (reservation.advanceAmount > 0) {
      payments.push({
        amount: reservation.advanceAmount,
        date: reservation.reservationDate,
        method: 'cash',
        notes: 'Advance payment from reservation',
      });
    }

    const sale = await Sale.create({
      layout: reservation.layout,
      plotId: reservation.plotId,
      plotNumber: reservation.plotNumber,
      customer: reservation.customer,
      reservation: reservation._id,
      totalPrice: reservation.totalPrice,
      payments,
      totalPaid: reservation.advanceAmount,
      balanceAmount: reservation.totalPrice - reservation.advanceAmount,
      salesPerson: reservation.salesPerson,
      approvedBy: req.user._id,
      status: reservation.balanceAmount <= 0 ? 'completed' : 'pending_payment',
    });

    // Update reservation status
    reservation.status = 'converted';
    await reservation.save();

    // Update plot status to sold
    const layout = await Layout.findById(reservation.layout);
    if (layout) {
      const plot = layout.plots.id(reservation.plotId);
      if (plot) {
        plot.status = 'sold';
        await layout.save();
      }
    }

    const populated = await sale.populate([
      { path: 'customer', select: 'name phone email' },
      { path: 'salesPerson', select: 'name email' },
      { path: 'approvedBy', select: 'name email' },
      { path: 'layout', select: 'name' },
    ]);

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create direct sale (without reservation)
// @route   POST /api/sales
// @access  Super Admin, Admin, Manager
const createDirectSale = async (req, res) => {
  try {
    const { layoutId, plotId, customerId, totalPrice, payment } = req.body;

    const layout = await Layout.findById(layoutId);
    if (!layout) {
      return res.status(404).json({ message: 'Layout not found' });
    }

    const plot = layout.plots.id(plotId);
    if (!plot) {
      return res.status(404).json({ message: 'Plot not found' });
    }

    if (plot.status === 'sold') {
      return res.status(400).json({ message: 'Plot is already sold' });
    }

    const payments = [];
    let totalPaid = 0;
    if (payment && payment.amount > 0) {
      payments.push(payment);
      totalPaid = payment.amount;
    }

    const price = totalPrice || plot.finalPrice || plot.basePrice || 0;

    const sale = await Sale.create({
      layout: layoutId,
      plotId: plot._id,
      plotNumber: plot.plotNumber,
      customer: customerId,
      totalPrice: price,
      payments,
      totalPaid,
      balanceAmount: price - totalPaid,
      salesPerson: req.user._id,
      approvedBy: req.user._id,
      status: totalPaid >= price ? 'completed' : 'pending_payment',
    });

    // Mark plot as sold
    plot.status = 'sold';
    await layout.save();

    // Cancel any active reservations for this plot
    await Reservation.updateMany(
      { layout: layoutId, plotId: plot._id, status: 'active' },
      { status: 'cancelled' }
    );

    const populated = await sale.populate([
      { path: 'customer', select: 'name phone email' },
      { path: 'salesPerson', select: 'name email' },
      { path: 'layout', select: 'name' },
    ]);

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add payment to sale
// @route   POST /api/sales/:id/payments
// @access  Super Admin, Admin, Manager
const addPayment = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    const { amount, method, reference, notes } = req.body;

    sale.payments.push({ amount, method, reference, notes });
    sale.totalPaid += amount;
    sale.balanceAmount = sale.totalPrice - sale.totalPaid;

    if (sale.balanceAmount <= 0) {
      sale.status = 'completed';
      sale.balanceAmount = 0;
    }

    await sale.save();

    const populated = await sale.populate([
      { path: 'customer', select: 'name phone email' },
      { path: 'salesPerson', select: 'name email' },
    ]);

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all sales
// @route   GET /api/sales
// @access  Authenticated
const getSales = async (req, res) => {
  try {
    const filter = {};

    // Sales persons only see their own sales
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

    const sales = await Sale.find(filter)
      .populate('customer', 'name phone email')
      .populate('salesPerson', 'name email')
      .populate('approvedBy', 'name email')
      .populate('layout', 'name city state company')
      .sort({ createdAt: -1 });

    res.json(sales);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single sale
// @route   GET /api/sales/:id
// @access  Authenticated
const getSale = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('customer')
      .populate('salesPerson', 'name email')
      .populate('approvedBy', 'name email')
      .populate('layout', 'name city state');

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    if (req.user.role === 'sales' && sale.salesPerson._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this sale' });
    }

    res.json(sale);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { convertReservationToSale, createDirectSale, addPayment, getSales, getSale };
