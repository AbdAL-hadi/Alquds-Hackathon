import { ACCESSIBILITY_STATUSES, LOCAL_IMPACT_CATEGORIES, PLACE_CATEGORIES, PLACE_INTERESTS } from '../models/constants.js';

function id(value) {
  return value == null ? null : String(value);
}

function localized(value, fallback = '') {
  if (value?.ar && value?.en) return { ar: String(value.ar).trim(), en: String(value.en).trim() };
  const text = typeof value === 'string' ? value.trim() : fallback;
  return { ar: text || fallback, en: text || fallback };
}

function bad(message) {
  return { error: 'INVALID_ADMIN_PAYLOAD', message };
}

function presentPlace(place, contentByPlace = new Map()) {
  const content = contentByPlace.get(id(place._id));
  return {
    id: id(place._id),
    slug: place.slug,
    name: place.name,
    description: place.description,
    location: place.location,
    category: place.category,
    interests: place.interests || [],
    visitMinutes: place.visitMinutes,
    costMinor: place.costMinor,
    currency: place.currency,
    openingHours: place.openingHours,
    wheelchairFriendly: place.wheelchairFriendly,
    stepFree: place.stepFree,
    accessibilityNotes: place.accessibilityNotes,
    localImpact: place.localImpact,
    localImpactCategory: place.localImpactCategory,
    localTip: place.localTip,
    published: place.published,
    archived: place.archived,
    guideContentStatus: content ? 'present' : 'missing',
    guideContent: content ? {
      language: content.language,
      shortText: content.shortText,
      detailedText: content.detailedText,
    } : null,
    createdAt: place.createdAt,
    updatedAt: place.updatedAt,
  };
}

function normalizePlacePayload(payload = {}, { partial = false } = {}) {
  const doc = {};
  if (!partial || payload.slug !== undefined) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(payload.slug || ''))) return bad('Invalid slug');
    doc.slug = String(payload.slug).trim().toLowerCase();
  }
  if (!partial || payload.name !== undefined) doc.name = localized(payload.name, doc.slug || 'Admin place');
  if (!partial || payload.description !== undefined) doc.description = localized(payload.description, doc.name?.en || 'Admin place description');
  if (!partial || payload.category !== undefined) {
    if (!PLACE_CATEGORIES.includes(payload.category)) return bad('Invalid category');
    doc.category = payload.category;
  }
  if (!partial || payload.interests !== undefined) {
    const interests = Array.isArray(payload.interests) ? payload.interests : [];
    if (!interests.length || interests.some(item => !PLACE_INTERESTS.includes(item))) return bad('Invalid interests');
    doc.interests = [...new Set(interests)];
  }
  if (!partial || payload.visitMinutes !== undefined) {
    const visitMinutes = Number(payload.visitMinutes);
    if (!Number.isInteger(visitMinutes) || visitMinutes < 1) return bad('Invalid visitMinutes');
    doc.visitMinutes = visitMinutes;
  }
  if (payload.costMinor !== undefined) {
    const costMinor = payload.costMinor === null ? null : Number(payload.costMinor);
    if (costMinor !== null && (!Number.isInteger(costMinor) || costMinor < 0)) return bad('Invalid costMinor');
    doc.costMinor = costMinor;
    doc.currency = costMinor === null ? null : String(payload.currency || 'ILS').toUpperCase();
  } else if (!partial) {
    doc.costMinor = null;
    doc.currency = null;
  }
  if (!partial || payload.location !== undefined) {
    const coordinates = payload.location?.coordinates || payload.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length !== 2 || !coordinates.every(Number.isFinite)) return bad('Invalid coordinates');
    doc.location = { type: 'Point', coordinates };
  }
  if (payload.openingHours !== undefined) doc.openingHours = payload.openingHours || null;
  if (payload.wheelchairFriendly !== undefined) doc.wheelchairFriendly = payload.wheelchairFriendly;
  if (payload.stepFree !== undefined) doc.stepFree = payload.stepFree;
  if (payload.accessibilityNotes !== undefined) doc.accessibilityNotes = payload.accessibilityNotes || null;
  if (payload.localImpact !== undefined) doc.localImpact = Boolean(payload.localImpact);
  if (payload.localImpactCategory !== undefined) {
    if (payload.localImpactCategory !== null && payload.localImpactCategory !== '' && !LOCAL_IMPACT_CATEGORIES.includes(payload.localImpactCategory)) return bad('Invalid localImpactCategory');
    doc.localImpactCategory = payload.localImpactCategory || null;
  }
  if (payload.localTip !== undefined) doc.localTip = payload.localTip ? localized(payload.localTip) : null;
  if (payload.published !== undefined) doc.published = Boolean(payload.published);
  if (!partial) {
    doc.timezone = payload.timezone || 'Asia/Jerusalem';
    doc.verifiedAt = null;
    doc.isLocal = payload.isLocal ?? null;
    doc.datasetVersion = 'admin-v1';
    doc.dataMode = 'demo';
    doc.archived = false;
  }
  return { doc };
}

async function sourceId(models) {
  const { Source } = models;
  const existing = await Source.findOne({ key: 'qudspath-admin-source-v1' }).select('_id').lean();
  if (existing) return existing._id;
  const created = await Source.create({
    key: 'qudspath-admin-source-v1',
    title: 'QudsPath admin-entered data',
    publisher: 'QudsPath admin',
    reference: 'Admin-entered demo data.',
    url: null,
    accessedAt: new Date(),
    license: 'Development use only',
    permission: 'Admin demo data',
    dataMode: 'demo',
  });
  return created._id;
}

async function contentMap(models, placeIds) {
  const contents = await models.Content.find({ placeId: { $in: placeIds }, published: true })
    .select('placeId language shortText detailedText revision')
    .sort({ revision: -1 })
    .lean();
  const map = new Map();
  for (const content of contents) if (!map.has(id(content.placeId))) map.set(id(content.placeId), content);
  return map;
}

async function upsertGuideContent(models, placeId, payload = {}) {
  const guide = payload.guideContent || {};
  const shortText = guide.shortText || payload.guideShortText;
  const detailedText = guide.detailedText || payload.guideStoryText;
  if (!shortText && !detailedText) return;
  const language = guide.language || payload.guideLanguage || 'en';
  const text = shortText || detailedText;
  await models.Content.findOneAndUpdate(
    { placeId, language, revision: 1 },
    {
      $set: {
        key: `admin-content-${id(placeId)}-${language}-r1`,
        placeId,
        language,
        shortText: shortText || text,
        detailedText: detailedText || text,
        facts: [],
        contentType: 'factual',
        revision: 1,
        reviewedAt: null,
        published: true,
        dataMode: 'demo',
      },
    },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
}

async function ensureRouteNode(models, placeId) {
  const existing = await models.RouteNode.findOne({ placeId });
  if (existing) return existing;
  const place = await models.Place.findById(placeId);
  if (!place) return null;
  return models.RouteNode.create({
    key: `admin-node-${id(placeId)}`,
    label: place.name?.en || place.slug,
    location: place.location,
    placeId,
    dataMode: 'demo',
  });
}

async function presentRoutes(models, routeEdges) {
  const nodeIds = [...new Set(routeEdges.flatMap(edge => [id(edge.fromNodeId), id(edge.toNodeId)]))];
  const nodes = await models.RouteNode.find({ _id: { $in: nodeIds } }).select('_id placeId').lean();
  const nodeMap = new Map(nodes.map(node => [id(node._id), id(node.placeId)]));
  return routeEdges.map(edge => ({
    id: id(edge._id),
    key: edge.key,
    fromPlaceId: nodeMap.get(id(edge.fromNodeId)) || null,
    toPlaceId: nodeMap.get(id(edge.toNodeId)) || null,
    walkingMinutes: edge.walkMinutes,
    distanceMeters: edge.distanceMeters,
    accessibilityStatus: edge.accessibilityStatus,
    accessibilityNotes: edge.accessibilityNotes,
    archived: edge.archived,
    createdAt: edge.createdAt,
    updatedAt: edge.updatedAt,
  }));
}

function normalizeRoutePayload(payload = {}, { partial = false } = {}) {
  const doc = {};
  if (!partial || payload.walkingMinutes !== undefined || payload.walkMinutes !== undefined) {
    const walkMinutes = Number(payload.walkingMinutes ?? payload.walkMinutes);
    if (!Number.isInteger(walkMinutes) || walkMinutes < 0) return bad('Invalid walkingMinutes');
    doc.walkMinutes = walkMinutes;
  }
  if (!partial || payload.distanceMeters !== undefined) {
    const distanceMeters = Number(payload.distanceMeters);
    if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return bad('Invalid distanceMeters');
    doc.distanceMeters = distanceMeters;
  }
  if (payload.accessibilityStatus !== undefined) {
    if (!ACCESSIBILITY_STATUSES.includes(payload.accessibilityStatus)) return bad('Invalid accessibilityStatus');
    doc.accessibilityStatus = payload.accessibilityStatus;
  }
  if (payload.accessibilityNotes !== undefined) doc.accessibilityNotes = payload.accessibilityNotes || null;
  return { doc };
}

export function createAdminRepository(models) {
  return Object.freeze({
    async listPlaces() {
      const places = await models.Place.find({}).sort({ slug: 1, _id: 1 }).lean();
      const contentByPlace = await contentMap(models, places.map(place => place._id));
      return { data: places.map(place => presentPlace(place, contentByPlace)), meta: { count: places.length } };
    },
    async createPlace(payload) {
      const normalized = normalizePlacePayload(payload);
      if (normalized.error) return normalized;
      if (await models.Place.exists({ slug: normalized.doc.slug })) return { error: 'DUPLICATE_SLUG' };
      const place = await models.Place.create({ ...normalized.doc, operationalSourceId: await sourceId(models) });
      await upsertGuideContent(models, place._id, payload);
      const contentByPlace = await contentMap(models, [place._id]);
      return { data: presentPlace(place.toObject(), contentByPlace) };
    },
    async updatePlace(placeId, payload) {
      const normalized = normalizePlacePayload(payload, { partial: true });
      if (normalized.error) return normalized;
      if (normalized.doc.slug && await models.Place.exists({ slug: normalized.doc.slug, _id: { $ne: placeId } })) return { error: 'DUPLICATE_SLUG' };
      const place = await models.Place.findByIdAndUpdate(placeId, { $set: normalized.doc }, { returnDocument: 'after', runValidators: true });
      if (!place) return { error: 'NOT_FOUND' };
      await upsertGuideContent(models, place._id, payload);
      const contentByPlace = await contentMap(models, [place._id]);
      return { data: presentPlace(place.toObject(), contentByPlace) };
    },
    async publishPlace(placeId, published) {
      const place = await models.Place.findByIdAndUpdate(placeId, { $set: { published: Boolean(published) } }, { returnDocument: 'after', runValidators: true });
      if (!place) return { error: 'NOT_FOUND' };
      const contentByPlace = await contentMap(models, [place._id]);
      return { data: presentPlace(place.toObject(), contentByPlace) };
    },
    async archivePlace(placeId) {
      const place = await models.Place.findByIdAndUpdate(placeId, { $set: { archived: true, published: false } }, { returnDocument: 'after', runValidators: true });
      if (!place) return { error: 'NOT_FOUND' };
      const contentByPlace = await contentMap(models, [place._id]);
      return { data: presentPlace(place.toObject(), contentByPlace) };
    },
    async listRoutes() {
      const edges = await models.RouteEdge.find({}).sort({ key: 1, _id: 1 }).lean();
      return { data: await presentRoutes(models, edges), meta: { count: edges.length } };
    },
    async createRoute(payload) {
      if (!payload.fromPlaceId || !payload.toPlaceId) return bad('fromPlaceId and toPlaceId are required');
      const [fromNode, toNode] = await Promise.all([ensureRouteNode(models, payload.fromPlaceId), ensureRouteNode(models, payload.toPlaceId)]);
      if (!fromNode || !toNode) return { error: 'PLACE_NOT_FOUND' };
      const normalized = normalizeRoutePayload(payload);
      if (normalized.error) return normalized;
      const edge = await models.RouteEdge.create({
        key: payload.key || `admin-route-${id(fromNode.placeId)}-${id(toNode.placeId)}-${Date.now()}`,
        fromNodeId: fromNode._id,
        toNodeId: toNode._id,
        ...normalized.doc,
        geometry: null,
        stairs: null,
        accessibilityStatus: normalized.doc.accessibilityStatus || 'unknown',
        availability: 'unknown',
        sourceId: await sourceId(models),
        datasetVersion: 'admin-v1',
        dataMode: 'demo',
        archived: false,
      });
      return { data: (await presentRoutes(models, [edge.toObject()]))[0] };
    },
    async updateRoute(routeId, payload) {
      const normalized = normalizeRoutePayload(payload, { partial: true });
      if (normalized.error) return normalized;
      const set = { ...normalized.doc };
      if (payload.fromPlaceId) {
        const node = await ensureRouteNode(models, payload.fromPlaceId);
        if (!node) return { error: 'PLACE_NOT_FOUND' };
        set.fromNodeId = node._id;
      }
      if (payload.toPlaceId) {
        const node = await ensureRouteNode(models, payload.toPlaceId);
        if (!node) return { error: 'PLACE_NOT_FOUND' };
        set.toNodeId = node._id;
      }
      const edge = await models.RouteEdge.findByIdAndUpdate(routeId, { $set: set }, { returnDocument: 'after', runValidators: true });
      if (!edge) return { error: 'NOT_FOUND' };
      return { data: (await presentRoutes(models, [edge.toObject()]))[0] };
    },
    async archiveRoute(routeId) {
      const edge = await models.RouteEdge.findByIdAndUpdate(routeId, { $set: { archived: true } }, { returnDocument: 'after', runValidators: true });
      if (!edge) return { error: 'NOT_FOUND' };
      return { data: (await presentRoutes(models, [edge.toObject()]))[0] };
    },
    async quality() {
      const [places, contents, edges, nodes] = await Promise.all([
        models.Place.find({ archived: { $ne: true } }).lean(),
        models.Content.find({ published: true }).select('placeId').lean(),
        models.RouteEdge.find({ archived: { $ne: true } }).lean(),
        models.RouteNode.find({}).select('_id placeId').lean(),
      ]);
      const contentIds = new Set(contents.map(content => id(content.placeId)));
      const placeIds = new Set(places.map(place => id(place._id)));
      const nodeMap = new Map(nodes.map(node => [id(node._id), id(node.placeId)]));
      const warnings = [];
      for (const place of places) {
        if (place.wheelchairFriendly === null || place.stepFree === null) warnings.push({ type: 'missing_accessibility', placeId: id(place._id), message: `${place.slug} is missing accessibility data` });
        if (!place.openingHours) warnings.push({ type: 'missing_opening_hours', placeId: id(place._id), message: `${place.slug} is missing opening hours` });
        if (!contentIds.has(id(place._id))) warnings.push({ type: 'missing_guide_content', placeId: id(place._id), message: `${place.slug} is missing guide/story text` });
        if (place.localImpact && !place.localImpactCategory) warnings.push({ type: 'missing_local_impact', placeId: id(place._id), message: `${place.slug} is missing local impact category` });
        if (place.published && (!place.name?.ar || !place.name?.en || !place.description?.ar || !place.description?.en || !place.interests?.length)) warnings.push({ type: 'published_incomplete', placeId: id(place._id), message: `${place.slug} is published with incomplete required fields` });
      }
      for (const edge of edges) {
        const fromPlaceId = nodeMap.get(id(edge.fromNodeId));
        const toPlaceId = nodeMap.get(id(edge.toNodeId));
        if (!fromPlaceId || !toPlaceId || !placeIds.has(fromPlaceId) || !placeIds.has(toPlaceId)) warnings.push({ type: 'broken_route_edge', routeId: id(edge._id), message: `${edge.key} points to a missing place` });
      }
      return { data: { warnings, warningsCount: warnings.length } };
    },
    async summary() {
      const [totalPlaces, publishedPlaces, totalRouteEdges, localImpactPlaces, quality] = await Promise.all([
        models.Place.countDocuments({ archived: { $ne: true } }),
        models.Place.countDocuments({ published: true, archived: { $ne: true } }),
        models.RouteEdge.countDocuments({ archived: { $ne: true } }),
        models.Place.countDocuments({ localImpact: true, archived: { $ne: true } }),
        this.quality(),
      ]);
      return {
        data: {
          totalPlaces,
          publishedPlaces,
          unpublishedPlaces: totalPlaces - publishedPlaces,
          totalRouteEdges,
          localImpactPlaces,
          dataQualityWarningsCount: quality.data.warningsCount,
        },
      };
    },
  });
}
