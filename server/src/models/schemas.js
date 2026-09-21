import mongoose from 'mongoose';
import {
  ACCESSIBILITY_STATUSES,
  AVAILABILITY_STATUSES,
  CONTENT_LANGUAGES,
  CONTENT_TYPES,
  COMMUNITY_CATEGORIES,
  DATA_MODES,
  EVENT_CATEGORIES,
  EVENT_STATUSES,
  JOURNEY_PACES,
  JOURNEY_STATUSES,
  LOCAL_IMPACT_CATEGORIES,
  MAP_BEST_TIMES,
  MAP_FEATURES,
  MAP_SUITABLE_FOR,
  PASSPORT_STAMP_TYPES,
  PLACE_CATEGORIES,
  PLACE_INTERESTS,
  PLACE_TYPES,
  TRIP_PLANNING_MODES,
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

const guideProfileSchema = new Schema({
  publicName: String,
  bio: String,
  languages: [String],
  profilePhotoUrl: String,
  yearsOfExperience: Number,
  certification: String,
  verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'] },
}, { _id: false });

const guideRouteStopSchema = new Schema({
  placeId: { type: Schema.Types.ObjectId, ref: 'Place', required: true },
  guideNotes: { type: String, trim: true, default: null, maxlength: 1000 },
}, { _id: false });

const guideRouteMeetingPointSchema = new Schema({
  type: { type: String, required: true, enum: ['place', 'custom'] },
  placeId: { type: Schema.Types.ObjectId, ref: 'Place', default: null },
  name: { type: String, trim: true, default: null, maxlength: 120 },
  location: { type: pointSchema, default: null },
}, { _id: false });

export function createUserSchema() {
  return new Schema({
    name: { type: String, trim: true, default: null, maxlength: 80 },
    displayName: { ...requiredText, maxlength: 80 },
    email: { ...requiredText, lowercase: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    normalizedEmail: { ...requiredText, lowercase: true, unique: true, index: true, maxlength: 254 },
    passwordHash: { ...requiredText, select: false },
    avatarUrl: { type: String, trim: true, default: null, maxlength: 2048 },
    preferredLanguage: { type: String, required: true, enum: CONTENT_LANGUAGES, default: 'ar' },
    role: { type: String, required: true, enum: ['user', 'tour_guide', 'admin'], default: 'user' },
    guideProfile: { type: guideProfileSchema, default: undefined },
  }, { timestamps: true });
}

export function createGuideRouteSchema() {
  const schema = new Schema({
    guideId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { ...requiredText, maxlength: 120 },
    description: { type: String, trim: true, default: null, maxlength: 2000 },
    languages: {
      type: [{ type: String, enum: CONTENT_LANGUAGES }],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length > 0, message: 'At least one language is required' },
    },
    stops: { type: [guideRouteStopSchema], default: [] },
    meetingPoint: { type: guideRouteMeetingPointSchema, default: null },
    geometry: { type: lineStringSchema, default: null },
    distanceMeters: { type: Number, default: null, min: 0 },
    durationSeconds: { type: Number, default: null, min: 0 },
    routeSource: { type: String, trim: true, default: null },
    routeUpdatedAt: { type: Date, default: null },
    status: { type: String, required: true, enum: ['draft', 'published', 'archived'], default: 'draft' },
    visibility: { type: String, required: true, enum: ['public', 'private'], default: 'private' },
    publishedAt: { type: Date, default: null },
  }, { timestamps: true });
  schema.index({ status: 1, visibility: 1, updatedAt: -1 });
  schema.index({ guideId: 1, status: 1, updatedAt: -1 });
  return schema;
}

export function createGuideSessionSchema() {
  const guideSessionStopSchema = new Schema({
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', required: true },
    guideNotes: { type: String, trim: true, default: null, maxlength: 1000 },
  }, { _id: false });

  const routeSnapshotSchema = new Schema({
    title: { ...requiredText, maxlength: 120 },
    description: { type: String, trim: true, default: null, maxlength: 2000 },
    languages: {
      type: [{ type: String, enum: CONTENT_LANGUAGES }],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length > 0, message: 'At least one language is required' },
    },
    stops: {
      type: [guideSessionStopSchema],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length >= 2, message: 'A session route requires at least two stops' },
    },
    meetingPoint: { type: guideRouteMeetingPointSchema, required: true },
    geometry: { type: lineStringSchema, required: true },
    distanceMeters: { type: Number, required: true, min: 0 },
    durationSeconds: { type: Number, required: true, min: 0 },
    routeSource: { type: String, trim: true, default: null },
    routeVisibility: { type: String, required: true, enum: ['public', 'private'] },
  }, { _id: false });

  const participantSchema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    joinedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, default: null },
    status: { type: String, required: true, enum: ['joined', 'left'], default: 'joined' },
  }, { _id: false });

  const schema = new Schema({
    guideId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    guideRouteId: { type: Schema.Types.ObjectId, ref: 'GuideRoute', required: true, index: true },
    routeSnapshot: { type: routeSnapshotSchema, required: true, immutable: true },
    joinCode: { type: String, required: true, unique: true, index: true },
    visibility: { type: String, required: true, enum: ['public', 'private'] },
    status: { type: String, required: true, enum: ['scheduled', 'live', 'ended', 'cancelled'], default: 'scheduled' },
    scheduledAt: { type: Date, default: null },
    maxParticipants: { type: Number, required: true, min: 1, max: 50, default: 20, validate: Number.isInteger },
    participants: { type: [participantSchema], default: [] },
    currentStopIndex: { type: Number, default: null, min: 0, validate: { validator: value => value === null || Number.isInteger(value), message: 'currentStopIndex must be an integer or null' } },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  }, { timestamps: true });
  schema.index({ status: 1 });
  schema.index({ scheduledAt: 1 });
  schema.index({ visibility: 1, status: 1, scheduledAt: 1 });
  schema.index({ guideId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'live' } });
  return schema;
}

export function createUserSessionSchema() {
  const schema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { ...requiredText, unique: true, index: true },
    expiresAt: { type: Date, required: true },
  }, { timestamps: true });
  schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return schema;
}

export function createEventSchema() {
  const schema = new Schema({
    seedKey: { type: String, trim: true, unique: true, sparse: true, select: false },
    titleAr: { ...requiredText, maxlength: 160 },
    titleEn: { type: String, trim: true, default: null, maxlength: 160 },
    descriptionAr: { ...requiredText, maxlength: 4000 },
    category: { type: String, required: true, enum: EVENT_CATEGORIES },
    coverImage: { type: String, trim: true, default: null, maxlength: 2048 },
    locationName: { ...requiredText, maxlength: 160 },
    address: { ...requiredText, maxlength: 300 },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    organizerName: { ...requiredText, maxlength: 160 },
    organizerContact: { type: String, trim: true, default: null, maxlength: 300 },
    ticketUrl: { type: String, trim: true, default: null, maxlength: 2048 },
    price: { type: Number, default: null, min: 0 },
    capacity: { type: Number, default: null, min: 1, validate: { validator: value => value === null || Number.isInteger(value), message: 'capacity must be an integer or null' } },
    status: { type: String, required: true, enum: EVENT_STATUSES, default: 'draft' },
    communityId: { type: Schema.Types.ObjectId, ref: 'Community', default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  }, { timestamps: true });
  schema.pre('validate', function validateTime() {
    if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) this.invalidate('endsAt', 'Event endsAt must be after startsAt');
  });
  schema.index({ status: 1, startsAt: 1 });
  schema.index({ category: 1, status: 1, startsAt: 1 });
  schema.index({ communityId: 1, status: 1, startsAt: 1 });
  schema.index({ latitude: 1, longitude: 1 });
  return schema;
}

export function createEventAttendanceSchema() {
  const schema = new Schema({
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  }, { timestamps: true });
  schema.index({ eventId: 1, userId: 1 }, { unique: true });
  schema.index({ userId: 1, createdAt: -1 });
  return schema;
}

export function createCommunitySchema() {
  const schema = new Schema({
    nameAr: { ...requiredText, maxlength: 160 },
    nameEn: { type: String, trim: true, default: null, maxlength: 160 },
    slug: { ...requiredText, lowercase: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    descriptionAr: { ...requiredText, maxlength: 4000 },
    descriptionEn: { type: String, trim: true, default: null, maxlength: 4000 },
    category: { type: String, required: true, enum: COMMUNITY_CATEGORIES },
    coverImage: { type: String, trim: true, default: null, maxlength: 2048 },
    locationName: { ...requiredText, maxlength: 160 },
    latitude: { type: Number, default: null, min: -90, max: 90 },
    longitude: { type: Number, default: null, min: -180, max: 180 },
    primaryGuideId: { type: Schema.Types.ObjectId, ref: 'CommunityGuide', default: null },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  }, { timestamps: true });
  schema.index({ isActive: 1, category: 1, nameAr: 1 });
  schema.index({ latitude: 1, longitude: 1 });
  return schema;
}

export function createCommunityGuideSchema() {
  const schema = new Schema({
    nameAr: { ...requiredText, maxlength: 160 },
    nameEn: { type: String, trim: true, default: null, maxlength: 160 },
    bioAr: { ...requiredText, maxlength: 4000 },
    bioEn: { type: String, trim: true, default: null, maxlength: 4000 },
    profileImage: { type: String, trim: true, default: null, maxlength: 2048 },
    languages: { type: [String], default: [] },
    expertise: { type: [String], default: [] },
    communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    contactPhone: { type: String, trim: true, default: null, maxlength: 80 },
    contactEmail: { type: String, trim: true, lowercase: true, default: null, maxlength: 254 },
    socialLinks: { type: Schema.Types.Mixed, default: null },
    isVerified: { type: Boolean, required: true, default: false },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  }, { timestamps: true });
  schema.index({ communityId: 1, isActive: 1 });
  return schema;
}

export function createFeedPostSchema() {
  const schema = new Schema({
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    journeyId: { type: Schema.Types.ObjectId, ref: 'Journey', default: null },
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', default: null },
    imageUrl: { ...requiredText, maxlength: 2048 },
    storagePublicId: { type: String, trim: true, default: null, maxlength: 512 },
    caption: { type: String, trim: true, default: null, maxlength: 500 },
    visibility: { type: String, required: true, enum: ['public', 'private'], default: 'public' },
    status: { type: String, required: true, enum: ['published', 'pending', 'archived'], default: 'published' },
  }, { timestamps: true });
  schema.index({ createdAt: -1, _id: -1 });
  schema.index({ authorId: 1, createdAt: -1 });
  schema.index({ journeyId: 1, createdAt: -1 });
  schema.index({ placeId: 1, createdAt: -1 });
  schema.index({ status: 1, visibility: 1, createdAt: -1 });
  return schema;
}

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
    detailedDescription: { type: localizedTextSchema, default: null },
    imageUrl: { type: String, trim: true, default: null, maxlength: 2048 },
    audioGuide: { type: Schema.Types.Mixed, default: null },
    location: { type: pointSchema, required: true },
    placeType: { type: String, required: true, enum: PLACE_TYPES, default: 'attraction' },
    category: { type: String, required: true, enum: PLACE_CATEGORIES },
    categories: { type: [{ type: String, enum: PLACE_CATEGORIES }], default: [] },
    features: { type: [{ type: String, enum: MAP_FEATURES }], default: [] },
    suitableFor: { type: [{ type: String, enum: MAP_SUITABLE_FOR }], default: [] },
    bestTime: { type: [{ type: String, enum: MAP_BEST_TIMES }], default: [] },
    mapVisibility: { type: Boolean, required: true, default: true },
    interests: {
      type: [{ type: String, enum: PLACE_INTERESTS }],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length > 0, message: 'At least one interest is required' },
    },
    visitMinutes: { type: Number, required: true, min: 1, validate: Number.isInteger },
    routeOrder: { type: Number, default: null, min: 1, validate: { validator: value => value === null || Number.isInteger(value), message: 'routeOrder must be a positive integer or null' } },
    costMinor: { type: Number, default: null, min: 0, validate: { validator: value => value === null || Number.isInteger(value), message: 'costMinor must be a non-negative integer or null' } },
    currency: { type: String, trim: true, uppercase: true, default: null, match: /^[A-Z]{3}$/ },
    openingHours: { type: Schema.Types.Mixed, default: null },
    priceRange: nullableText,
    rating: { type: Number, default: null, min: 0, max: 5 },
    address: { type: localizedTextSchema, default: null },
    phone: nullableText,
    websiteUrl: nullableText,
    bookingUrl: nullableText,
    cuisineType: { type: localizedTextSchema, default: null },
    amenities: { type: [String], default: [] },
    timezone: requiredText,
    operationalSourceId: { type: Schema.Types.ObjectId, ref: 'Source', default: null },
    verifiedAt: { type: Date, default: null },
    isLocal: { type: Boolean, default: null },
    wheelchairFriendly: { type: Boolean, default: null },
    stepFree: { type: Boolean, default: null },
    accessibilityStatus: { type: String, required: true, enum: ACCESSIBILITY_STATUSES, default: 'unknown' },
    accessibilityNotes: nullableText,
    localImpact: { type: Boolean, default: false },
    localImpactCategory: { type: String, enum: LOCAL_IMPACT_CATEGORIES, default: null },
    localTip: { type: localizedTextSchema, default: null },
    published: { type: Boolean, required: true, default: false },
    archived: { type: Boolean, required: true, default: false },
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
    accessibilityNotes: nullableText,
    availability: { type: String, required: true, enum: AVAILABILITY_STATUSES, default: 'unknown' },
    sourceId: { type: Schema.Types.ObjectId, ref: 'Source', required: true },
    archived: { type: Boolean, required: true, default: false },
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

export function createPassportSchema() {
  const stampSchema = new Schema({
    key: requiredText,
    type: { type: String, required: true, enum: PASSPORT_STAMP_TYPES },
    title: requiredText,
    description: requiredText,
    journeyId: { type: Schema.Types.ObjectId, ref: 'Journey', default: null },
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', default: null },
    challengeId: nullableText,
    earnedAt: { type: Date, required: true },
  }, { _id: false });

  const localImpactSchema = new Schema({
    localStopsVisited: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
    categoriesSupported: { type: [{ type: String, enum: LOCAL_IMPACT_CATEGORIES }], default: [] },
    score: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
    message: requiredText,
  }, { _id: false });

  const schema = new Schema({
    identityKey: { ...requiredText, unique: true },
    userId: nullableText,
    sessionId: nullableText,
    stamps: { type: [stampSchema], default: [] },
    completedJourneysCount: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
    completedJourneyIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Journey' }], default: [] },
    visitedPlaceIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Place' }], default: [] },
    completedChallengeIds: { type: [String], default: [] },
    localImpact: { type: localImpactSchema, default: () => ({ message: 'Start visiting local stops to build your impact.' }) },
  }, { timestamps: true });

  schema.pre('validate', function requireIdentity() {
    if (!this.userId && !this.sessionId) this.invalidate('identityKey', 'Passport requires userId or sessionId');
  });

  schema.index({ userId: 1 });
  schema.index({ sessionId: 1 });

  return schema;
}

export function createJourneySchema() {
  const stopSchema = new Schema({
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', required: true },
    slug: requiredText,
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, default: null },
    detailedDescription: { type: localizedTextSchema, default: null },
    location: { type: pointSchema, default: null },
    category: { type: String, required: true, enum: PLACE_CATEGORIES },
    placeType: { type: String, required: true, enum: PLACE_TYPES, default: 'attraction' },
    interests: { type: [{ type: String, enum: PLACE_INTERESTS }], default: [] },
    visitMinutesEstimate: { type: Number, required: true, min: 1, validate: Number.isInteger },
    travelFromPreviousMinutesEstimate: { type: Number, required: true, min: 0, validate: Number.isInteger },
    costMinorEstimate: { type: Number, default: null, min: 0, validate: { validator: value => value === null || Number.isInteger(value), message: 'costMinorEstimate must be a non-negative integer or null' } },
    estimateNotes: { type: [String], default: [] },
  }, { _id: false });

  const progressSchema = new Schema({
    currentStopIndex: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
    visitedStops: { type: [{ type: Schema.Types.ObjectId, ref: 'Place' }], default: [] },
    skippedStops: { type: [{ type: Schema.Types.ObjectId, ref: 'Place' }], default: [] },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    lastActionAt: { type: Date, default: null },
  }, { _id: false });

  const schema = new Schema({
    userId: nullableText,
    sessionId: nullableText,
    dayLabel: { type: String, trim: true, default: null, maxlength: 40 },
    journeyTitle: { type: String, trim: true, default: null, maxlength: 160 },
    selectedDate: { type: Date, required: true },
    startLocation: requiredText,
    startCoordinates: { type: pointSchema, default: null },
    destinationCoordinates: { type: pointSchema, default: null },
    datasetVersion: nullableText,
    availableHours: { type: Number, required: true, min: 0.5, max: 24 },
    budgetMinor: { type: Number, required: true, min: 0, validate: Number.isInteger },
    currency: { type: String, trim: true, uppercase: true, default: 'ILS', match: /^[A-Z]{3}$/ },
    preferredLanguage: { type: String, required: true, enum: CONTENT_LANGUAGES },
    interests: {
      type: [{ type: String, enum: PLACE_INTERESTS }],
      required: true,
      validate: { validator: value => Array.isArray(value) && value.length > 0, message: 'At least one interest is required' },
    },
    categories: { type: [{ type: String, enum: PLACE_CATEGORIES }], default: [] },
    accessibilityRequirements: {
      type: [String],
      default: [],
      validate: { validator: value => Array.isArray(value), message: 'accessibilityRequirements must be an array' },
    },
    includeRestaurants: { type: Boolean, required: true, default: false },
    includeHotels: { type: Boolean, required: true, default: false },
    pace: { type: String, required: true, enum: JOURNEY_PACES },
    selectedPlaces: { type: [{ type: Schema.Types.ObjectId, ref: 'Place' }], default: [] },
    orderedStops: { type: [stopSchema], default: [] },
    revision: { type: Number, required: true, min: 1, validate: Number.isInteger, default: 1 },
    estimatedTotalDurationMinutes: { type: Number, required: true, min: 0, validate: Number.isInteger },
    estimatedWalkingTravelMinutes: { type: Number, required: true, min: 0, validate: Number.isInteger },
    distanceMeters: { type: Number, default: null, min: 0 },
    durationSeconds: { type: Number, default: null, min: 0 },
    geometry: { type: lineStringSchema, default: null },
    routeSource: { type: String, trim: true, default: null },
    routeUpdatedAt: { type: Date, default: null },
    recommendationSource: { type: String, required: true, enum: ['rules', 'ai'], default: 'rules' },
    recommendationReason: { type: String, trim: true, default: null, maxlength: 500 },
    recommendationWarnings: { type: [String], default: [] },
    estimatedCostMinor: { type: Number, required: true, min: 0, validate: Number.isInteger },
    warnings: { type: [String], default: [] },
    unmetPreferences: { type: [String], default: [] },
    estimatesAreApproximate: { type: Boolean, required: true, default: true },
    progress: { type: progressSchema, default: () => ({}) },
    status: { type: String, required: true, enum: JOURNEY_STATUSES, default: 'planned' },
  }, { timestamps: true });

  schema.pre('validate', function validatePreferences() {
    if (!this.userId && !this.sessionId) return;
    if (this.availableHours <= 0) this.invalidate('availableHours', 'availableHours must be positive');
    if (this.budgetMinor < 0) this.invalidate('budgetMinor', 'budgetMinor must be non-negative');
  });

  schema.index({ userId: 1, createdAt: -1 });
  schema.index({ sessionId: 1, createdAt: -1 });

  return schema;
}

export function createTripSchema() {
  const recommendationSchema = new Schema({
    placeId: { type: Schema.Types.ObjectId, ref: 'Place', required: true },
    name: { type: localizedTextSchema, required: true },
    location: { type: pointSchema, required: true },
    costMinorEstimate: { type: Number, default: null, min: 0 },
    costKnown: { type: Boolean, required: true, default: false },
    averageDistanceMeters: { type: Number, default: null, min: 0 },
    explanation: requiredText,
  }, { _id: false });
  const restaurantSchema = new Schema({
    day: { type: Number, required: true, min: 1, max: 10 },
    recommendation: { type: recommendationSchema, required: true },
  }, { _id: false });
  const daySchema = new Schema({
    day: { type: Number, required: true, min: 1, max: 10 },
    dayLabel: { type: String, trim: true, default: null, maxlength: 40 },
    journeyTitle: { type: String, trim: true, default: null, maxlength: 160 },
    date: { type: Date, required: true },
    theme: requiredText,
    interests: { type: [{ type: String, enum: PLACE_INTERESTS }], required: true },
    journeyId: { type: Schema.Types.ObjectId, ref: 'Journey', required: true },
  }, { _id: false });
  const budgetSchema = new Schema({
    totalBudgetMinor: { type: Number, required: true, min: 0 },
    estimatedAccommodationCostMinor: { type: Number, default: null, min: 0 },
    estimatedFoodCostMinor: { type: Number, default: null, min: 0 },
    estimatedAttractionCostMinor: { type: Number, required: true, min: 0, default: 0 },
    estimatedTripCostMinor: { type: Number, default: null, min: 0 },
    remainingBudgetMinor: { type: Number, default: null },
    hasUnknownCosts: { type: Boolean, required: true, default: false },
    unknownCostCategories: { type: [String], default: [] },
  }, { _id: false });
  const dailyPreferenceSchema = new Schema({
    day: { type: Number, required: true, min: 1, max: 10 },
    interests: { type: [{ type: String, enum: PLACE_INTERESTS }], required: true },
  }, { _id: false });
  const schema = new Schema({
    userId: nullableText,
    sessionId: nullableText,
    arrivalDate: { type: Date, required: true },
    numberOfDays: { type: Number, required: true, min: 1, max: 10, validate: Number.isInteger },
    nights: { type: Number, required: true, min: 0, max: 9, validate: Number.isInteger },
    totalBudgetMinor: { type: Number, required: true, min: 0, validate: Number.isInteger },
    currency: { type: String, required: true, trim: true, uppercase: true, default: 'ILS', match: /^[A-Z]{3}$/ },
    planningMode: { type: String, required: true, enum: TRIP_PLANNING_MODES },
    interests: { type: [{ type: String, enum: PLACE_INTERESTS }], required: true },
    dailyPreferences: { type: [dailyPreferenceSchema], default: [] },
    availableHoursPerDay: { type: Number, required: true, min: 0.5, max: 24 },
    pace: { type: String, required: true, enum: JOURNEY_PACES },
    startLocation: requiredText,
    startCoordinates: { type: pointSchema, default: null },
    preferredLanguage: { type: String, required: true, enum: CONTENT_LANGUAGES },
    hotelRecommendation: { type: recommendationSchema, default: null },
    restaurantRecommendations: { type: [restaurantSchema], default: [] },
    days: { type: [daySchema], required: true },
    journeyIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Journey' }], required: true },
    budgetSummary: { type: budgetSchema, required: true },
    plannerSource: { type: String, required: true, enum: ['ai', 'rules'], default: 'rules' },
    warnings: { type: [String], default: [] },
  }, { timestamps: true });
  schema.pre('validate', function requireTripIdentity() {
    if (!this.userId && !this.sessionId) this.invalidate('sessionId', 'Trip requires userId or sessionId');
    if (this.days?.length !== this.numberOfDays) this.invalidate('days', 'Trip must contain one journey per day');
  });
  schema.index({ userId: 1, createdAt: -1 });
  schema.index({ sessionId: 1, createdAt: -1 });
  return schema;
}
