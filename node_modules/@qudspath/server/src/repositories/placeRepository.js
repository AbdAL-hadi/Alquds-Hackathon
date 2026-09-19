import { DEMO_DATASET_VERSION } from '../models/constants.js';
import { PLACE_TYPES } from '../models/constants.js';

const placeFields = '_id slug name description detailedDescription imageUrl audioGuide location placeType category categories features suitableFor bestTime mapVisibility interests visitMinutes costMinor currency openingHours priceRange rating address phone websiteUrl bookingUrl cuisineType amenities timezone isLocal wheelchairFriendly stepFree accessibilityStatus accessibilityNotes localImpact localImpactCategory localTip dataMode datasetVersion';
const contentFields = '_id placeId language shortText detailedText facts contentType revision reviewedAt dataMode';
const sourceFields = '_id key title publisher url reference accessedAt license permission dataMode';

function id(value) {
  return value == null ? null : String(value);
}

export function presentPlace(place) {
  return {
    id: id(place._id),
    slug: place.slug,
    name: place.name,
    description: place.description,
    detailedDescription: place.detailedDescription || null,
    imageUrl: place.imageUrl || null,
    audioGuide: place.audioGuide || null,
    location: place.location,
    placeType: place.placeType || 'attraction',
    category: place.category,
    categories: place.categories || [place.category].filter(Boolean),
    features: place.features || [],
    suitableFor: place.suitableFor || [],
    bestTime: place.bestTime || [],
    mapVisibility: place.mapVisibility !== false,
    interests: place.interests,
    visitMinutes: place.visitMinutes,
    costMinor: place.costMinor,
    currency: place.currency,
    openingHours: place.openingHours,
    priceRange: place.priceRange || null,
    rating: Number.isFinite(place.rating) ? place.rating : null,
    address: place.address || null,
    phone: place.phone || null,
    websiteUrl: place.websiteUrl || null,
    bookingUrl: place.bookingUrl || null,
    cuisineType: place.cuisineType || null,
    amenities: place.amenities || [],
    timezone: place.timezone,
    isLocal: place.isLocal,
    wheelchairFriendly: place.wheelchairFriendly,
    stepFree: place.stepFree,
    accessibilityStatus: place.accessibilityStatus || 'unknown',
    accessibilityNotes: place.accessibilityNotes,
    localImpact: place.localImpact,
    localImpactCategory: place.localImpactCategory,
    localTip: place.localTip,
    dataMode: place.dataMode,
    datasetVersion: place.datasetVersion,
  };
}

function escapedExpression(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createPlaceRepository(models) {
  const { Place, Content, Source } = models;
  return Object.freeze({
    async listPublished(filters = {}) {
      const query = { published: true, archived: { $ne: true } };
      const conditions = [];
      if (filters.map) {
        query.mapVisibility = true;
        query['location.type'] = 'Point';
      }
      if (filters.category) conditions.push({ $or: [{ category: filters.category }, { categories: filters.category }] });
      if (filters.interest) query.interests = filters.interest;
      if (filters.type) {
        conditions.push(PLACE_TYPES.includes(filters.type)
          ? { placeType: filters.type }
          : { $or: [{ category: filters.type }, { categories: filters.type }] });
      }
      if (filters.feature) query.features = filters.feature;
      if (filters.search) {
        const expression = new RegExp(escapedExpression(filters.search), 'i');
        conditions.push({ $or: [
          { slug: expression },
          { 'name.ar': expression },
          { 'name.en': expression },
          { 'description.ar': expression },
          { 'description.en': expression },
          { 'address.ar': expression },
          { 'address.en': expression },
          { 'cuisineType.ar': expression },
          { 'cuisineType.en': expression },
        ] });
      }
      if (conditions.length) query.$and = conditions;
      if (Number.isFinite(filters.latitude) && Number.isFinite(filters.longitude)) {
        query.location = {
          $geoWithin: {
            $centerSphere: [[filters.longitude, filters.latitude], (filters.radius || 2000) / 6371000],
          },
        };
      }
      const places = await Place.find(query).select(placeFields).sort({ slug: 1, _id: 1 }).lean();
      const versions = [...new Set(places.map(place => place.datasetVersion).filter(Boolean))];
      return {
        data: places.map(presentPlace),
        meta: { count: places.length, datasetVersion: versions.length === 1 ? versions[0] : DEMO_DATASET_VERSION },
      };
    },
    async findPublishedByIdentifier(identifier) {
      const lookup = /^[a-f\d]{24}$/i.test(identifier) ? { _id: identifier } : { slug: identifier };
      const place = await Place.findOne({ ...lookup, published: true, archived: { $ne: true } }).select(`${placeFields} operationalSourceId`).lean();
      if (!place) return null;
      const placeId = place._id;
      const contents = await Content.find({ placeId, published: true }).select(contentFields).sort({ language: 1, revision: -1 }).lean();
      const sourceIds = new Set(place.operationalSourceId ? [id(place.operationalSourceId)] : []);
      for (const content of contents) for (const fact of content.facts) for (const sourceId of fact.sourceIds) sourceIds.add(id(sourceId));
      const sources = sourceIds.size
        ? await Source.find({ _id: { $in: [...sourceIds] } }).select(sourceFields).sort({ key: 1 }).lean()
        : [];
      return {
        data: {
          ...presentPlace(place),
          content: contents.map(content => ({
            id: id(content._id), language: content.language, shortText: content.shortText,
            detailedText: content.detailedText,
            facts: content.facts.map(fact => ({ text: fact.text, sourceIds: fact.sourceIds.map(id) })),
            contentType: content.contentType, revision: content.revision,
            reviewedAt: content.reviewedAt, dataMode: content.dataMode,
          })),
          sources: sources.map(source => ({
            id: id(source._id), key: source.key, title: source.title, publisher: source.publisher,
            url: source.url, reference: source.reference, accessedAt: source.accessedAt,
            license: source.license, permission: source.permission, dataMode: source.dataMode,
          })),
        },
      };
    },
    async findPublishedById(placeId) {
      return this.findPublishedByIdentifier(placeId);
    },
  });
}
