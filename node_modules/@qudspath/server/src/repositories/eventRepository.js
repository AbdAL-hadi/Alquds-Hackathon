import { EVENT_CATEGORIES, EVENT_STATUSES } from '../models/constants.js';
import { presentCommunity, presentGuide } from './communityRepository.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;

function id(value) {
  return value == null ? null : String(value);
}

function text(value, field, { required = false, max = 4000 } = {}) {
  if (value === undefined && !required) return { value: undefined };
  if (typeof value !== 'string') return { error: `${field} must be text` };
  const clean = value.trim();
  if (required && !clean) return { error: `${field} is required` };
  if (clean.length > max) return { error: `${field} is too long` };
  return { value: clean || null };
}

function dateValue(value, field, { required = false } = {}) {
  if (value === undefined && !required) return { value: undefined };
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? { error: `${field} must be a valid date` } : { value: date };
}

function optionalUrl(value, field) {
  if (value === undefined) return { value: undefined };
  if (value === null || value === '') return { value: null };
  if (typeof value !== 'string' || value.length > 2048) return { error: `${field} must be a valid URL` };
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return { error: `${field} must be a valid URL` };
    return { value: url.toString() };
  } catch {
    return { error: `${field} must be a valid URL` };
  }
}

function normalizeEventPayload(payload = {}, { partial = false } = {}) {
  const doc = {};
  const errors = [];
  const requiredFields = [
    ['titleAr', 160], ['descriptionAr', 4000], ['locationName', 160], ['address', 300], ['organizerName', 160],
  ];
  for (const [field, max] of requiredFields) {
    if (!partial || payload[field] !== undefined) {
      const result = text(payload[field], field, { required: !partial, max });
      if (result.error) errors.push(result.error); else doc[field] = result.value;
    }
  }
  if (!partial || payload.titleEn !== undefined) {
    const result = text(payload.titleEn, 'titleEn', { max: 160 });
    if (result.error) errors.push(result.error); else doc.titleEn = result.value;
  }
  if (!partial || payload.category !== undefined) {
    if (!EVENT_CATEGORIES.includes(payload.category)) errors.push('category is invalid'); else doc.category = payload.category;
  }
  if (!partial || payload.coverImage !== undefined) {
    const result = optionalUrl(payload.coverImage, 'coverImage');
    if (result.error) errors.push(result.error); else doc.coverImage = result.value;
  }
  if (!partial || payload.organizerContact !== undefined) {
    const result = text(payload.organizerContact, 'organizerContact', { max: 300 });
    if (result.error) errors.push(result.error); else doc.organizerContact = result.value;
  }
  if (!partial || payload.ticketUrl !== undefined) {
    const result = optionalUrl(payload.ticketUrl, 'ticketUrl');
    if (result.error) errors.push(result.error); else doc.ticketUrl = result.value;
  }
  if (!partial || payload.communityId !== undefined) {
    if (payload.communityId !== null && (typeof payload.communityId !== 'string' || !OBJECT_ID.test(payload.communityId))) errors.push('communityId is invalid');
    else doc.communityId = payload.communityId || null;
  }
  if (!partial || payload.latitude !== undefined) {
    const value = Number(payload.latitude);
    if (!Number.isFinite(value) || value < -90 || value > 90) errors.push('latitude is invalid'); else doc.latitude = value;
  }
  if (!partial || payload.longitude !== undefined) {
    const value = Number(payload.longitude);
    if (!Number.isFinite(value) || value < -180 || value > 180) errors.push('longitude is invalid'); else doc.longitude = value;
  }
  if (!partial || payload.startsAt !== undefined) {
    const result = dateValue(payload.startsAt, 'startsAt', { required: !partial });
    if (result.error) errors.push(result.error); else doc.startsAt = result.value;
  }
  if (!partial || payload.endsAt !== undefined) {
    const result = dateValue(payload.endsAt, 'endsAt', { required: !partial });
    if (result.error) errors.push(result.error); else doc.endsAt = result.value;
  }
  if (doc.startsAt && doc.endsAt && doc.endsAt <= doc.startsAt) errors.push('endsAt must be after startsAt');
  if (!partial || payload.price !== undefined) {
    if (payload.price === undefined || payload.price === null || payload.price === '') doc.price = null;
    else {
      const value = Number(payload.price);
      if (!Number.isFinite(value) || value < 0) errors.push('price is invalid'); else doc.price = value;
    }
  }
  if (!partial || payload.capacity !== undefined) {
    if (payload.capacity === undefined || payload.capacity === null || payload.capacity === '') doc.capacity = null;
    else {
      const value = Number(payload.capacity);
      if (!Number.isInteger(value) || value < 1) errors.push('capacity is invalid'); else doc.capacity = value;
    }
  }
  return errors.length ? { error: 'INVALID_EVENT_PAYLOAD', message: errors.join('; ') } : { doc };
}

function presentEvent(event, { attendanceCount = 0, isAttending = false, admin = false, context = null } = {}) {
  return {
    id: id(event._id),
    titleAr: event.titleAr,
    titleEn: event.titleEn || null,
    descriptionAr: event.descriptionAr,
    category: event.category,
    coverImage: event.coverImage || null,
    locationName: event.locationName,
    address: event.address,
    latitude: event.latitude,
    longitude: event.longitude,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    organizerName: event.organizerName,
    organizerContact: event.organizerContact || null,
    ticketUrl: event.ticketUrl || null,
    price: event.price ?? null,
    capacity: event.capacity ?? null,
    status: event.status,
    communityId: id(event.communityId),
    community: context?.community || null,
    guide: context?.guide || null,
    attendanceCount,
    isAttending: Boolean(isAttending),
    ...(admin ? { createdBy: id(event.createdBy), createdAt: event.createdAt, updatedAt: event.updatedAt } : {}),
  };
}

function queryRegex(value) {
  return value ? new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
}

export function createEventRepository(models) {
  const { Event, EventAttendance, Community, CommunityGuide } = models;

  async function contextFor(event, { admin = false } = {}) {
    if (!event.communityId) return null;
    const community = await Community.findOne({ _id: event.communityId, ...(admin ? {} : { isActive: true }) }).lean();
    if (!community) return null;
    const guide = community.primaryGuideId
      ? await CommunityGuide.findOne({ _id: community.primaryGuideId, ...(admin ? {} : { isActive: true }) }).lean()
      : null;
    if (!guide && !admin) return null;
    return {
      community: presentCommunity(community, guide ? presentGuide(guide, { admin }) : null, { admin }),
      guide: guide ? presentGuide(guide, { admin }) : null,
    };
  }

  async function withAttendance(events, userId, { admin = false } = {}) {
    const ids = events.map(event => event._id);
    if (!ids.length) return [];
    const grouped = await EventAttendance.aggregate([
      { $match: { eventId: { $in: ids } } },
      { $group: { _id: '$eventId', count: { $sum: 1 } } },
    ]);
    const counts = new Map(grouped.map(item => [id(item._id), item.count]));
    const attending = userId
      ? new Set((await EventAttendance.find({ eventId: { $in: ids }, userId }).select('eventId').lean()).map(item => id(item.eventId)))
      : new Set();
    const contexts = await Promise.all(events.map(event => contextFor(event, { admin })));
    return events.map((event, index) => presentEvent(event, { attendanceCount: counts.get(id(event._id)) || 0, isAttending: attending.has(id(event._id)), admin, context: contexts[index] }));
  }

  function buildQuery({ admin = false, status, category, communityId, q, date, from, to } = {}) {
    const query = admin ? {} : { status: 'published' };
    if (admin && status) query.status = status;
    if (category) query.category = category;
    if (communityId) query.communityId = communityId;
    const regex = queryRegex(q);
    if (regex) query.$or = [{ titleAr: regex }, { titleEn: regex }, { locationName: regex }, { address: regex }];
    if (from || to || date === 'upcoming' || date === 'past') {
      query.startsAt = {};
      if (from) query.startsAt.$gte = new Date(from);
      if (to) query.startsAt.$lte = new Date(to);
      if (date === 'upcoming') query.startsAt.$gte = new Date();
      if (date === 'past') {
        delete query.startsAt;
        query.endsAt = { $lt: new Date() };
      }
    }
    return query;
  }

  return Object.freeze({
    async listPublic(filters = {}) {
      const page = filters.page || 1;
      const limit = filters.limit || 12;
      const query = buildQuery(filters);
      const [events, total] = await Promise.all([
        Event.find(query).sort({ startsAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
        Event.countDocuments(query),
      ]);
      return { data: await withAttendance(events, filters.userId), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
    },

    async listAdmin(filters = {}) {
      const page = filters.page || 1;
      const limit = filters.limit || 20;
      const query = buildQuery({ ...filters, admin: true });
      const [events, total] = await Promise.all([
        Event.find(query).sort({ startsAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
        Event.countDocuments(query),
      ]);
      return { data: await withAttendance(events, null, { admin: true }), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
    },

    async findById(eventId, { userId = null, admin = false } = {}) {
      const query = { _id: eventId, ...(admin ? {} : { status: 'published' }) };
      const event = await Event.findOne(query).lean();
      if (!event) return null;
      return { data: (await withAttendance([event], userId, { admin }))[0] };
    },

    async create(payload, createdBy) {
      const normalized = normalizeEventPayload(payload);
      if (normalized.error) return normalized;
      if (normalized.doc.communityId && !await Community.exists({ _id: normalized.doc.communityId })) return { error: 'COMMUNITY_NOT_FOUND' };
      const event = await Event.create({ ...normalized.doc, status: 'draft', createdBy });
      return { data: presentEvent(event.toObject(), { admin: true }) };
    },

    async update(eventId, payload) {
      const normalized = normalizeEventPayload(payload, { partial: true });
      if (normalized.error) return normalized;
      const event = await Event.findById(eventId);
      if (!event) return { error: 'NOT_FOUND' };
      if (normalized.doc.communityId && !await Community.exists({ _id: normalized.doc.communityId })) return { error: 'COMMUNITY_NOT_FOUND' };
      Object.assign(event, normalized.doc);
      await event.save();
      return { data: presentEvent(event.toObject(), { admin: true, context: await contextFor(event.toObject(), { admin: true }) }) };
    },

    async setStatus(eventId, status) {
      if (!EVENT_STATUSES.includes(status) || status === 'draft') return { error: 'INVALID_EVENT_STATUS' };
      const existing = await Event.findById(eventId).lean();
      if (!existing) return { error: 'NOT_FOUND' };
      if (status === 'published') {
        if (!existing.communityId) return { error: 'COMMUNITY_REQUIRED' };
        const context = await contextFor(existing);
        if (!context?.community?.isActive || !context.guide?.isActive) return { error: 'COMMUNITY_GUIDE_REQUIRED' };
      }
      const event = await Event.findByIdAndUpdate(eventId, { $set: { status } }, { returnDocument: 'after', runValidators: true }).lean();
      return { data: presentEvent(event, { admin: true, context: await contextFor(event, { admin: true }) }) };
    },

    async delete(eventId) {
      const event = await Event.findByIdAndDelete(eventId).lean();
      if (!event) return { error: 'NOT_FOUND' };
      await EventAttendance.deleteMany({ eventId });
      return { data: { id: id(event._id), deleted: true } };
    },

    async attend(eventId, userId) {
      const event = await Event.findOne({ _id: eventId, status: 'published' }).lean();
      if (!event) return { error: 'NOT_FOUND' };
      if (event.endsAt <= new Date()) return { error: 'EVENT_ENDED' };
      const existing = await EventAttendance.findOne({ eventId, userId }).lean();
      if (existing) {
        const count = await EventAttendance.countDocuments({ eventId });
        return { data: { eventId: id(event._id), attending: true, attendanceCount: count }, alreadyAttending: true };
      }
      if (event.capacity !== null && event.capacity !== undefined && await EventAttendance.countDocuments({ eventId }) >= event.capacity) return { error: 'EVENT_FULL' };
      try {
        await EventAttendance.create({ eventId, userId });
      } catch (error) {
        if (error?.code === 11000) return { data: { eventId: id(event._id), attending: true }, alreadyAttending: true };
        throw error;
      }
      return { data: { eventId: id(event._id), attending: true, attendanceCount: await EventAttendance.countDocuments({ eventId }) }, alreadyAttending: false };
    },

    async cancelAttendance(eventId, userId) {
      const event = await Event.findOne({ _id: eventId, status: 'published' }).select('_id').lean();
      if (!event) return { error: 'NOT_FOUND' };
      await EventAttendance.deleteOne({ eventId, userId });
      return { data: { eventId: id(event._id), attending: false, attendanceCount: await EventAttendance.countDocuments({ eventId }) } };
    },
  });
}

export { normalizeEventPayload, presentEvent };
