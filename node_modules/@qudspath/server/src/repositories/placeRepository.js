import { DEMO_DATASET_VERSION } from '../models/constants.js';

const placeFields = '_id slug name description detailedDescription imageUrl audioGuide location category interests visitMinutes costMinor currency openingHours timezone isLocal wheelchairFriendly stepFree accessibilityStatus accessibilityNotes localImpact localImpactCategory localTip dataMode datasetVersion';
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
    category: place.category,
    interests: place.interests,
    visitMinutes: place.visitMinutes,
    costMinor: place.costMinor,
    currency: place.currency,
    openingHours: place.openingHours,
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

export function createPlaceRepository(models) {
  const { Place, Content, Source } = models;
  return Object.freeze({
    async listPublished(filters = {}) {
      const query = { published: true, archived: { $ne: true } };
      if (filters.category) query.category = filters.category;
      if (filters.interest) query.interests = filters.interest;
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
