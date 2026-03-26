const mongoose = require('mongoose');

const infrastructureSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['road', 'water_pipeline', 'drainage', 'electricity', 'park', 'common_area'],
    required: true,
  },
  label: { type: String, default: '' },
  roadWidth: { type: Number, default: 15 }, // width in meters (used for roads)
  roadLabel: { type: String, default: '' }, // e.g. "15-MT WIDE ROAD"
  // GeoJSON: Polygon for areas (parks, common_area), LineString for lines (road, pipeline, etc.)
  geometry: {
    type: {
      type: String,
      enum: ['Polygon', 'LineString'],
      required: true,
    },
    coordinates: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  style: {
    color: { type: String },
    weight: { type: Number },
    opacity: { type: Number },
    fillColor: { type: String },
    fillOpacity: { type: Number },
  },
});

const plotSchema = new mongoose.Schema({
  plotNumber: { type: String, required: true },
  geometry: {
    type: {
      type: String,
      enum: ['Polygon'],
      default: 'Polygon',
    },
    coordinates: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  area: { type: Number },
  length: { type: Number },
  width: { type: Number },
  status: {
    type: String,
    enum: ['available', 'reserved', 'sold'],
    default: 'available',
  },
  facing: {
    type: String,
    enum: ['north', 'south', 'east', 'west', 'north-east', 'north-west', 'south-east', 'south-west', ''],
    default: '',
  },
  plotType: {
    type: String,
    enum: ['regular', 'corner', 'park_facing', 'main_road_facing'],
    default: 'regular',
  },
  basePrice: { type: Number, default: 0 },
  premiumPercentage: { type: Number, default: 0 },
  discountPercentage: { type: Number, default: 0 },
  finalPrice: { type: Number, default: 0 },
  dimensions: { type: String },
});

const layoutSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a layout name'],
    trim: true,
  },
  description: { type: String, default: '' },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: [true, 'Layout must belong to a company'],
  },
  country: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Country',
  },
  // Layout boundary as GeoJSON Polygon
  boundary: {
    type: {
      type: String,
      enum: ['Polygon'],
      default: 'Polygon',
    },
    coordinates: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  center: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  zoom: { type: Number, default: 18 },
  totalLandSize: { type: String },
  totalArea: { type: String },
  address: { type: String },
  city: { type: String },
  state: { type: String },
  landmarks: [{
    name: { type: String, required: true },
    type: {
      type: String,
      enum: ['school', 'hospital', 'highway', 'railway_station', 'bus_stand', 'airport', 'shopping_mall', 'temple', 'church', 'mosque', 'other'],
      default: 'other',
    },
    distance: { type: String },
  }],
  amenities: [{
    name: { type: String, required: true },
    type: {
      type: String,
      enum: ['water_supply', 'electricity', 'sewage', 'security', 'clubhouse', 'swimming_pool', 'gym', 'playground', 'garden', 'other'],
      default: 'other',
    },
    available: { type: Boolean, default: true },
  }],
  infrastructure: [infrastructureSchema],
  plots: [plotSchema],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['draft', 'published'],
    default: 'draft',
  },
}, {
  timestamps: true,
});

layoutSchema.index({ 'boundary': '2dsphere' });

module.exports = mongoose.model('Layout', layoutSchema);
