const mongoose = require('mongoose');

const portalConfigSchema = new mongoose.Schema({
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true,
    unique: true,
  },
  isPublished: { type: Boolean, default: false },
  slug: { type: String, unique: true, sparse: true },

  // Branding
  branding: {
    logoUrl: { type: String, default: '' },
    faviconUrl: { type: String, default: '' },
    brandName: { type: String, default: '' },
    tagline: { type: String, default: '' },
  },

  // Colors
  colors: {
    primary: { type: String, default: '#2563eb' },
    secondary: { type: String, default: '#1e40af' },
    accent: { type: String, default: '#f59e0b' },
    background: { type: String, default: '#ffffff' },
    surface: { type: String, default: '#f8fafc' },
    textPrimary: { type: String, default: '#0f172a' },
    textSecondary: { type: String, default: '#475569' },
    border: { type: String, default: '#e2e8f0' },
    success: { type: String, default: '#10b981' },
    warning: { type: String, default: '#f59e0b' },
    danger: { type: String, default: '#ef4444' },
  },

  // Typography
  typography: {
    fontFamily: { type: String, default: 'Inter' },
    headingFontFamily: { type: String, default: '' },
    baseFontSize: { type: Number, default: 16 },
    headingWeight: { type: Number, default: 700 },
    bodyWeight: { type: Number, default: 400 },
    lineHeight: { type: Number, default: 1.6 },
  },

  // Hero
  hero: {
    enabled: { type: Boolean, default: true },
    backgroundImage: { type: String, default: '' },
    overlayColor: { type: String, default: '#000000' },
    overlayOpacity: { type: Number, default: 0.5 },
    title: { type: String, default: 'Find Your Dream Property' },
    subtitle: { type: String, default: 'Explore premium plots and layouts in top locations.' },
    ctaText: { type: String, default: 'Browse Layouts' },
    ctaLink: { type: String, default: '#layouts' },
    textAlign: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
    minHeight: { type: Number, default: 500 },
  },

  // Header
  header: {
    backgroundColor: { type: String, default: '#ffffff' },
    textColor: { type: String, default: '#0f172a' },
    sticky: { type: Boolean, default: true },
    showContactInfo: { type: Boolean, default: false },
    contactPhone: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    navLinks: [{
      label: { type: String },
      url: { type: String },
      newTab: { type: Boolean, default: false },
    }],
  },

  // Footer
  footer: {
    backgroundColor: { type: String, default: '#0f172a' },
    textColor: { type: String, default: '#e2e8f0' },
    copyrightText: { type: String, default: '© {year} All rights reserved.' },
    showSocialLinks: { type: Boolean, default: false },
    social: {
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      twitter: { type: String, default: '' },
      youtube: { type: String, default: '' },
      linkedin: { type: String, default: '' },
    },
    columns: [{
      title: { type: String },
      links: [{
        label: { type: String },
        url: { type: String },
      }],
    }],
  },

  // Layout Cards
  layoutCards: {
    borderRadius: { type: Number, default: 12 },
    boxShadow: { type: String, default: 'subtle' },
    hoverShadow: { type: String, default: 'medium' },
    showImage: { type: Boolean, default: true },
    showPrice: { type: Boolean, default: true },
    showAmenities: { type: Boolean, default: true },
    showLandmarks: { type: Boolean, default: true },
    showAvailabilityBar: { type: Boolean, default: true },
  },

  // Plots
  plots: {
    availableColor: { type: String, default: '#10b981' },
    reservedColor: { type: String, default: '#f59e0b' },
    soldColor: { type: String, default: '#ef4444' },
    showPricing: { type: Boolean, default: true },
    showDimensions: { type: Boolean, default: true },
    showFacing: { type: Boolean, default: true },
    showPlotType: { type: Boolean, default: true },
    enableEnquiry: { type: Boolean, default: true },
  },

  // Enquiry Form
  enquiryForm: {
    enabled: { type: Boolean, default: true },
    title: { type: String, default: 'Enquire About This Plot' },
    submitText: { type: String, default: 'Send Enquiry' },
    successMessage: { type: String, default: 'Thank you! We will contact you soon.' },
    notificationEmail: { type: String, default: '' },
    fields: [{
      name: { type: String },
      label: { type: String },
      type: { type: String, enum: ['text', 'email', 'phone', 'textarea', 'select'], default: 'text' },
      required: { type: Boolean, default: false },
      options: { type: String, default: '' },
    }],
  },

  // Buttons
  buttons: {
    borderRadius: { type: Number, default: 8 },
    primaryBg: { type: String, default: '#2563eb' },
    primaryText: { type: String, default: '#ffffff' },
    secondaryBg: { type: String, default: '#ffffff' },
    secondaryText: { type: String, default: '#2563eb' },
    secondaryBorder: { type: String, default: '#2563eb' },
    fontSize: { type: Number, default: 14 },
    padding: { type: String, default: 'medium' },
    textTransform: { type: String, default: 'none' },
  },

  // SEO
  seo: {
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
    ogImage: { type: String, default: '' },
    keywords: { type: String, default: '' },
  },

  // Custom CSS
  customCss: { type: String, default: '' },

  // Per-page, per-section configuration (flexible Mixed type)
  pages: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },

  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, {
  timestamps: true,
  minimize: false, // preserve empty objects in pages
});

module.exports = mongoose.model('PortalConfig', portalConfigSchema);
