import mongoose from 'mongoose';
import {
  ACCESSIBILITY_STATUSES,
  AVAILABILITY_STATUSES,
  CONTENT_LANGUAGES,
  CONTENT_TYPES,
  DATA_MODES,
  PLACE_CATEGORIES,
  PLACE_INTERESTS,
} from './constants.js';

const { Schema } = mongoose;

const requiredText = { type: String, required: true, trim: true, minlength: 1 };
const nullableText = { type: String, trim: true, default: null };
const dataMode = { type: String, required: true, enum: DATA_MODES };

function validPosition(value) {
  return Array.isArray(value)
    && value.length === 2
    && Number.isFinite(value[0])
    && value[0] >= -180
    && value[0] <= 180
    && Number.isFinite(value[1])
    && value[1] >= -90
    && value[1] <= 90;
}

const pointSchema = new Schema({
  type: { type: String, required: true, enum: ['Point'], default: 'Point' },
  coordinates: {
    type: [Number],
    required: true,
    validate: { validator: validPosition, message: 'Point coordinates must be [longitude, latitude] within valid bounds' },
  },
}, { _id: false });

const lineStringSchema = new Schema({
  type: { type: String, required: true, enum: ['LineString'], default: 'LineString' },
  coordinates: {
    type: [[Number]],
    required: true,
    validate: {
      validator: value => Array.isArray(value) && value.length >= 2 && value.every(validPosition),
      message: 'LineString requires at least two valid [longitude, latitude] positions',
    },
  },
}, { _id: false });

const localizedTextSchema = new Schema({
  ar: requiredText,
  en: requiredText,
}, { _id: false });

export function createSourceSchema() {
  const schema = new Schema({
    key: { ...requiredText, unique: true },
    title: requiredText,
    publisher: requiredText,
    url: nullableText,
    reference: nullableText,
    accessedAt: { type: Date, required: true },
    license: requiredText,
    permission: requiredText,
    dataMode,
  }, { timestamps: true });
  schema.pre('validate', function requireLocator() {
    if (!this.url && !this.reference) this.invalidate('reference', 'A source requires url or reference');
  });
  return schema;
}

export function createPlaceSchema() {
  const schema = new Schema({
    slug: { ...requiredText, lowercase: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    location: { type: pointSchema, required: true },
    category: { type: String, required: true, enum: PLACE_CATEGORIES },
    interests: {
      type: [{ type: String, enum: PLACE_INTERESTS }],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length > 0, message: 'At least one interest is required' },
    },
    visitMinutes: { type: Number, required: true, min: 1, validate: Number.isInteger },
    costMinor: { type: Number, default: null, min: 0, validate: { validator: value => value === null || Number.isInteger(value), message: 'costMinor must be a non-negative integer or null' } },
    currency: { type: String, trim: true, uppercase: true, default: null, match: /^[A-Z]{3}$/ },
    openingHours: { type: Schema.Types.Mixed, default: null },
    timezone: requiredText,
    operationalSourceId: { type: Schema.Types.ObjectId, ref: 'Source', default: null },
    verifiedAt: { type: Date, default: null },
    isLocal: { type: Boolean, default: null },
    published: { type: Boolean, required: true, default: false },
    datasetVersion: requiredText,
    dataMode,
  }, { timestamps: true });
  schema.pre('validate', function validateCostCurrency() {
    if ((this.costMinor === null) !== (this.currency === null)) {
      this.invalidate('currency', 'costMinor and currency must both be known or both be null');
    }
  });
  schema.index({ location: '2dsphere' });
  return schema;
}

export function createRouteNodeSchema() {
  const schema = new Schema({
    key: { ...requiredText, unique: true },
    label: requiredText,
    location: { type: pointSchema, required: true },
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', default: null },
    dataMode,
  }, { timestamps: true });
  schema.index({ location: '2dsphere' });
  return schema;
}

export function createRouteEdgeSchema() {
  return new Schema({
    key: { ...requiredText, unique: true },
    fromNodeId: { type: Schema.Types.ObjectId, ref: 'RouteNode', required: true },
    toNodeId: { type: Schema.Types.ObjectId, ref: 'RouteNode', required: true },
    walkMinutes: { type: Number, required: true, min: 0, validate: Number.isInteger },
    distanceMeters: { type: Number, required: true, min: 0 },
    geometry: { type: lineStringSchema, default: null },
    stairs: { type: Boolean, default: null },
    accessibilityStatus: { type: String, required: true, enum: ACCESSIBILITY_STATUSES, default: 'unknown' },
    availability: { type: String, required: true, enum: AVAILABILITY_STATUSES, default: 'unknown' },
    sourceId: { type: Schema.Types.ObjectId, ref: 'Source', required: true },
    datasetVersion: requiredText,
    dataMode,
  }, { timestamps: true });
}

export function createContentSchema() {
  const factSchema = new Schema({
    text: requiredText,
    sourceIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Source' }],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length > 0, message: 'A fact requires at least one source' },
    },
  }, { _id: false });
  const schema = new Schema({
    key: { ...requiredText, unique: true, sparse: true },
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', required: true },
    language: { type: String, required: true, enum: CONTENT_LANGUAGES },
    shortText: requiredText,
    detailedText: requiredText,
    facts: { type: [factSchema], default: [] },
    contentType: { type: String, required: true, enum: CONTENT_TYPES },
    revision: { type: Number, required: true, min: 1, validate: Number.isInteger },
    reviewedAt: { type: Date, default: null },
    published: { type: Boolean, required: true, default: false },
    dataMode,
  }, { timestamps: true });
  schema.index({ placeId: 1, language: 1, revision: 1 }, { unique: true });
  return schema;
}
