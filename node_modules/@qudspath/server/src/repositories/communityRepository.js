import { COMMUNITY_CATEGORIES } from '../models/constants.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;

function id(value) {
  return value == null ? null : String(value);
}

function cleanText(value, field, { required = false, max = 4000 } = {}) {
  if (value === undefined && !required) return { value: undefined };
  if (typeof value !== 'string') return { error: `${field} must be text` };
  const clean = value.trim();
  if (required && !clean) return { error: `${field} is required` };
  if (clean.length > max) return { error: `${field} is too long` };
  return { value: clean || null };
}

function urlValue(value, field) {
  if (value === undefined) return { value: undefined };
  if (value === null || value === '') return { value: null };
  if (typeof value !== 'string' || value.length > 2048) return { error: `${field} must be a valid URL` };
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) ? { value: parsed.toString() } : { error: `${field} must be a valid URL` };
  } catch { return { error: `${field} must be a valid URL` }; }
}

function coordinate(value, field, min, max, { nullable = false } = {}) {
  if (value === undefined) return { value: undefined };
  if (nullable && (value === null || value === '')) return { value: null };
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? { value: parsed } : { error: `${field} is invalid` };
}

function listValue(value, field) {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || item.trim().length > 80)) return { error: `${field} must be an array of text` };
  return { value: value.map(item => item.trim()).filter(Boolean) };
}

function normalizeCommunity(payload = {}, { partial = false } = {}) {
  const doc = {};
  const errors = [];
  for (const [field, max] of [['nameAr', 160], ['descriptionAr', 4000], ['locationName', 160]]) {
    if (!partial || payload[field] !== undefined) {
      const result = cleanText(payload[field], field, { required: !partial, max });
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  for (const [field, max] of [['nameEn', 160], ['descriptionEn', 4000]]) {
    if (!partial || payload[field] !== undefined) {
      const result = cleanText(payload[field], field, { max });
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  if (!partial || payload.slug !== undefined) {
    if (typeof payload.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(payload.slug.trim())) errors.push('slug is invalid');
    else doc.slug = payload.slug.trim().toLowerCase();
  }
  if (!partial || payload.category !== undefined) {
    if (!COMMUNITY_CATEGORIES.includes(payload.category)) errors.push('category is invalid'); else doc.category = payload.category;
  }
  if (!partial || payload.coverImage !== undefined) {
    const result = urlValue(payload.coverImage, 'coverImage');
    if (result.error) errors.push(result.error); else doc.coverImage = result.value;
  }
  for (const [field, min, max] of [['latitude', -90, 90], ['longitude', -180, 180]]) {
    if (!partial || payload[field] !== undefined) {
      const result = coordinate(payload[field], field, min, max, { nullable: true });
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  if (payload.primaryGuideId !== undefined) {
    if (payload.primaryGuideId !== null && (typeof payload.primaryGuideId !== 'string' || !OBJECT_ID.test(payload.primaryGuideId))) errors.push('primaryGuideId is invalid');
    else doc.primaryGuideId = payload.primaryGuideId || null;
  } else if (!partial) doc.primaryGuideId = null;
  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== 'boolean') errors.push('isActive must be boolean'); else doc.isActive = payload.isActive;
  }
  return errors.length ? { error: 'INVALID_COMMUNITY_PAYLOAD', message: errors.join('; ') } : { doc };
}

function normalizeGuide(payload = {}, { partial = false } = {}) {
  const doc = {};
  const errors = [];
  for (const [field, max] of [['nameAr', 160], ['bioAr', 4000]]) {
    if (!partial || payload[field] !== undefined) {
      const result = cleanText(payload[field], field, { required: !partial, max });
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  for (const [field, max] of [['nameEn', 160], ['bioEn', 4000], ['contactPhone', 80], ['contactEmail', 254]]) {
    if (!partial || payload[field] !== undefined) {
      const result = cleanText(payload[field], field, { max });
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  for (const field of ['profileImage']) {
    if (!partial || payload[field] !== undefined) {
      const result = urlValue(payload[field], field);
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  for (const field of ['languages', 'expertise']) {
    if (!partial || payload[field] !== undefined) {
      const result = listValue(payload[field], field);
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  if (!partial || payload.communityId !== undefined) {
    if (typeof payload.communityId !== 'string' || !OBJECT_ID.test(payload.communityId)) errors.push('communityId is invalid'); else doc.communityId = payload.communityId;
  }
  if (payload.userId !== undefined) {
    if (payload.userId !== null && (typeof payload.userId !== 'string' || !OBJECT_ID.test(payload.userId))) errors.push('userId is invalid'); else doc.userId = payload.userId || null;
  }
  if (payload.isVerified !== undefined) {
    if (typeof payload.isVerified !== 'boolean') errors.push('isVerified must be boolean'); else doc.isVerified = payload.isVerified;
  }
  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== 'boolean') errors.push('isActive must be boolean'); else doc.isActive = payload.isActive;
  }
  if (payload.socialLinks !== undefined) {
    if (payload.socialLinks !== null && (typeof payload.socialLinks !== 'object' || Array.isArray(payload.socialLinks))) errors.push('socialLinks must be an object'); else doc.socialLinks = payload.socialLinks;
  }
  return errors.length ? { error: 'INVALID_GUIDE_PAYLOAD', message: errors.join('; ') } : { doc };
}

function presentGuide(guide, { admin = false } = {}) {
  return {
    id: id(guide._id), nameAr: guide.nameAr, nameEn: guide.nameEn || null, bioAr: guide.bioAr, bioEn: guide.bioEn || null,
    profileImage: guide.profileImage || null, languages: guide.languages || [], expertise: guide.expertise || [],
    communityId: id(guide.communityId), isVerified: Boolean(guide.isVerified), isActive: Boolean(guide.isActive),
    ...(admin ? { userId: id(guide.userId), contactPhone: guide.contactPhone || null, contactEmail: guide.contactEmail || null, socialLinks: guide.socialLinks || null, createdBy: id(guide.createdBy), createdAt: guide.createdAt, updatedAt: guide.updatedAt } : {}),
  };
}

function presentCommunity(community, guide = null, { admin = false } = {}) {
  return {
    id: id(community._id), nameAr: community.nameAr, nameEn: community.nameEn || null, slug: community.slug,
    descriptionAr: community.descriptionAr, descriptionEn: community.descriptionEn || null, category: community.category,
    coverImage: community.coverImage || null, locationName: community.locationName, latitude: community.latitude ?? null,
    longitude: community.longitude ?? null, primaryGuideId: id(community.primaryGuideId), guide,
    isActive: Boolean(community.isActive),
    ...(admin ? { createdBy: id(community.createdBy), createdAt: community.createdAt, updatedAt: community.updatedAt } : {}),
  };
}

export function createCommunityRepository(models) {
  const { Community, CommunityGuide, Event } = models;

  async function guideForCommunity(community, { admin = false, activeOnly = !admin } = {}) {
    if (!community?.primaryGuideId) return null;
    const query = { _id: community.primaryGuideId, ...(activeOnly ? { isActive: true } : {}) };
    const guide = await CommunityGuide.findOne(query).lean();
    return guide ? presentGuide(guide, { admin }) : null;
  }

  async function bundle(community, options = {}) {
    const guide = await guideForCommunity(community, options);
    return presentCommunity(community, guide, options);
  }

  return Object.freeze({
    async listPublic({ category, q, page = 1, limit = 12 } = {}) {
      const query = { isActive: true };
      if (category) query.category = category;
      if (q) query.$or = [{ nameAr: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { nameEn: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { locationName: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
      const [communities, total] = await Promise.all([Community.find(query).sort({ nameAr: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(), Community.countDocuments(query)]);
      const data = [];
      for (const community of communities) {
        const item = await bundle(community);
        if (item.guide) data.push(item);
      }
      return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
    },

    async findPublic(communityId) {
      const community = await Community.findOne({ _id: communityId, isActive: true }).lean();
      if (!community) return null;
      const item = await bundle(community);
      return item.guide ? item : null;
    },

    async listEvents(communityId, { page = 1, limit = 12, userId = null } = {}) {
      const community = await Community.findOne({ _id: communityId, isActive: true }).lean();
      if (!community) return null;
      const guide = await guideForCommunity(community);
      if (!guide) return null;
      const query = { communityId, status: 'published' };
      const [events, total] = await Promise.all([Event.find(query).sort({ startsAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(), Event.countDocuments(query)]);
      return { community: presentCommunity(community, guide), data: events, meta: { page, limit, total, pages: Math.ceil(total / limit) }, userId };
    },

    async findGuide(communityId) {
      const community = await Community.findOne({ _id: communityId, isActive: true }).lean();
      if (!community) return null;
      const guide = await guideForCommunity(community);
      return guide ? { community: presentCommunity(community, guide), data: guide } : null;
    },

    async listGuides({ page = 1, limit = 12, q } = {}) {
      const query = { isActive: true };
      if (q) query.$or = [{ nameAr: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { nameEn: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
      const [guides, total] = await Promise.all([CommunityGuide.find(query).sort({ nameAr: 1 }).skip((page - 1) * limit).limit(limit).lean(), CommunityGuide.countDocuments(query)]);
      const data = [];
      for (const guide of guides) {
        const community = await Community.findOne({ _id: guide.communityId, isActive: true }).lean();
        if (community) data.push({ ...presentGuide(guide), community: presentCommunity(community, presentGuide(guide)) });
      }
      return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
    },

    async findGuideById(guideId) {
      const guide = await CommunityGuide.findOne({ _id: guideId, isActive: true }).lean();
      if (!guide) return null;
      const community = await Community.findOne({ _id: guide.communityId, isActive: true }).lean();
      return community ? { data: { ...presentGuide(guide), community: presentCommunity(community, presentGuide(guide)) } } : null;
    },

    async listAdmin({ page = 1, limit = 20, q, category, isActive } = {}) {
      const query = {};
      if (category) query.category = category;
      if (isActive !== undefined) query.isActive = isActive;
      if (q) query.$or = [{ nameAr: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { slug: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
      const [communities, total] = await Promise.all([Community.find(query).sort({ nameAr: 1 }).skip((page - 1) * limit).limit(limit).lean(), Community.countDocuments(query)]);
      return { data: await Promise.all(communities.map(community => bundle(community, { admin: true, activeOnly: false }))), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
    },

    async listAdminGuides({ communityId } = {}) {
      const query = communityId ? { communityId } : {};
      const guides = await CommunityGuide.find(query).sort({ nameAr: 1 }).lean();
      return { data: guides.map(guide => presentGuide(guide, { admin: true })) };
    },

    async createCommunity(payload, createdBy) {
      const normalized = normalizeCommunity(payload);
      if (normalized.error) return normalized;
      if (normalized.doc.primaryGuideId) {
        const guide = await CommunityGuide.findOne({ _id: normalized.doc.primaryGuideId, isActive: true }).lean();
        if (!guide) return { error: 'GUIDE_NOT_FOUND' };
      }
      const community = await Community.create({ ...normalized.doc, createdBy });
      return { data: await bundle(community.toObject(), { admin: true, activeOnly: false }) };
    },

    async updateCommunity(communityId, payload) {
      const normalized = normalizeCommunity(payload, { partial: true });
      if (normalized.error) return normalized;
      const community = await Community.findById(communityId);
      if (!community) return { error: 'NOT_FOUND' };
      if (normalized.doc.primaryGuideId) {
        const guide = await CommunityGuide.findOne({ _id: normalized.doc.primaryGuideId, isActive: true }).lean();
        if (!guide) return { error: 'GUIDE_NOT_FOUND' };
        if (String(guide.communityId) !== String(community._id)) return { error: 'GUIDE_COMMUNITY_MISMATCH' };
      }
      Object.assign(community, normalized.doc);
      await community.save();
      return { data: await bundle(community.toObject(), { admin: true, activeOnly: false }) };
    },

    async deleteCommunity(communityId) {
      if (await Event.exists({ communityId })) return { error: 'COMMUNITY_HAS_EVENTS' };
      const deleted = await Community.findByIdAndDelete(communityId).lean();
      if (!deleted) return { error: 'NOT_FOUND' };
      await CommunityGuide.deleteMany({ communityId });
      return { data: { id: id(deleted._id), deleted: true } };
    },

    async createGuide(payload, createdBy) {
      const normalized = normalizeGuide(payload);
      if (normalized.error) return normalized;
      if (!await Community.exists({ _id: normalized.doc.communityId })) return { error: 'COMMUNITY_NOT_FOUND' };
      const guide = await CommunityGuide.create({ ...normalized.doc, createdBy });
      return { data: presentGuide(guide.toObject(), { admin: true }) };
    },

    async updateGuide(guideId, payload) {
      const normalized = normalizeGuide(payload, { partial: true });
      if (normalized.error) return normalized;
      if (normalized.doc.communityId && !await Community.exists({ _id: normalized.doc.communityId })) return { error: 'COMMUNITY_NOT_FOUND' };
      const guide = await CommunityGuide.findById(guideId);
      if (!guide) return { error: 'NOT_FOUND' };
      if (normalized.doc.communityId && String(guide.communityId) !== String(normalized.doc.communityId) && await Community.exists({ primaryGuideId: guideId })) return { error: 'GUIDE_IS_PRIMARY' };
      Object.assign(guide, normalized.doc);
      await guide.save();
      return { data: presentGuide(guide.toObject(), { admin: true }) };
    },

    async deleteGuide(guideId) {
      if (await Community.exists({ primaryGuideId: guideId })) return { error: 'GUIDE_IS_PRIMARY' };
      const deleted = await CommunityGuide.findByIdAndDelete(guideId).lean();
      return deleted ? { data: { id: id(deleted._id), deleted: true } } : { error: 'NOT_FOUND' };
    },

    async getEventContext(communityId, { admin = false } = {}) {
      if (!communityId) return null;
      const community = await Community.findOne({ _id: communityId, ...(admin ? {} : { isActive: true }) }).lean();
      if (!community) return null;
      const guide = await guideForCommunity(community, { admin, activeOnly: !admin });
      if (!guide && !admin) return null;
      return { community: presentCommunity(community, guide, { admin }), guide };
    },

    async getDefaultSeedCommunity() {
      return Community.findOne({ slug: 'heritage-history' }).select('_id').lean();
    },
  });
}

export { normalizeCommunity, normalizeGuide, presentCommunity, presentGuide };
