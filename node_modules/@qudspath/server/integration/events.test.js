import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createAdminRepository } from '../src/repositories/adminRepository.js';
import { createEventRepository } from '../src/repositories/eventRepository.js';
import { seedEventsData } from '../src/services/seedEventsData.js';

let mongo;
let database;
let app;
let communityId;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_events' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  const authRepository = createAuthRepository(database.models);
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository,
    adminRepository: createAdminRepository(database.models),
    eventRepository: createEventRepository(database.models),
  });
  const community = await database.models.Community.create({
    nameAr: 'مجتمع الاختبارات', slug: 'test-community', descriptionAr: 'مجتمع لاختبارات الفعاليات', category: 'heritage-history', locationName: 'القدس', latitude: 31.778, longitude: 35.229,
  });
  const guide = await database.models.CommunityGuide.create({ nameAr: 'مرشد الاختبارات', bioAr: 'مرشد محلي للاختبارات', communityId: community._id, isVerified: true });
  await database.models.Community.updateOne({ _id: community._id }, { $set: { primaryGuideId: guide._id } });
  communityId = String(community._id);
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

async function register(email) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/register').send({ displayName: email.split('@')[0], email, password: 'secure password 123' }).expect(201);
  return { agent, id: response.body.data.id };
}

function eventPayload(overrides = {}) {
  const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
  return {
    titleAr: 'مهرجان القدس التجريبي', titleEn: 'Demo Jerusalem Festival', descriptionAr: 'فعالية تجريبية لاختبار نظام الفعاليات.',
    category: 'festival', coverImage: 'https://example.com/event.jpg', locationName: 'ساحة البلدة القديمة', address: 'القدس، البلدة القديمة',
    latitude: 31.778, longitude: 35.229, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), organizerName: 'QudsPath', price: 15, capacity: 10,
    communityId,
    ...overrides,
  };
}

test('events enforce admin role, publish safely, paginate public data, and keep private fields out', async () => {
  const admin = await register('events-admin@example.com');
  const user = await register('events-user@example.com');
  await database.models.User.updateOne({ _id: admin.id }, { $set: { role: 'admin' } }, { runValidators: true });

  await user.agent.get('/api/admin/events').expect(403);
  await user.agent.post('/api/admin/events').send(eventPayload()).expect(403);
  await admin.agent.post('/api/admin/events').send(eventPayload({ endsAt: new Date(Date.now() + 1000).toISOString(), startsAt: new Date(Date.now() + 5000).toISOString() })).expect(400);

  const created = await admin.agent.post('/api/admin/events').send(eventPayload()).expect(201);
  assert.equal(created.body.data.status, 'draft');
  assert.equal(created.body.data.createdBy, admin.id);
  const beforePublish = await user.agent.get('/api/events').expect(200);
  assert.equal(beforePublish.body.meta.total, 0);

  const published = await admin.agent.post(`/api/admin/events/${created.body.data.id}/publish`).expect(200);
  assert.equal(published.body.data.status, 'published');
  const publicList = await user.agent.get('/api/events').query({ category: 'festival', q: 'مهرجان', page: 1, limit: 1 }).expect(200);
  assert.equal(publicList.body.meta.total, 1);
  assert.equal(publicList.body.data[0].titleAr, 'مهرجان القدس التجريبي');
  assert.equal(publicList.body.data[0].createdBy, undefined);
  const detail = await user.agent.get(`/api/events/${created.body.data.id}`).expect(200);
  assert.equal(detail.body.data.isAttending, false);
  assert.equal(detail.body.data.attendanceCount, 0);
});

test('event attendance is authenticated, idempotent, removable, and cannot use ended events', async () => {
  const admin = await register('attendance-admin@example.com');
  const firstUser = await register('attendance-one@example.com');
  const secondUser = await register('attendance-two@example.com');
  await database.models.User.updateOne({ _id: admin.id }, { $set: { role: 'admin' } }, { runValidators: true });
  const created = await admin.agent.post('/api/admin/events').send(eventPayload({ titleAr: 'فعالية الحضور' })).expect(201);
  await admin.agent.post(`/api/admin/events/${created.body.data.id}/publish`).expect(200);

  await request(app).post(`/api/events/${created.body.data.id}/attendance`).expect(401);
  const first = await firstUser.agent.post(`/api/events/${created.body.data.id}/attendance`).expect(201);
  assert.equal(first.body.data.attendanceCount, 1);
  const duplicate = await firstUser.agent.post(`/api/events/${created.body.data.id}/attendance`).expect(201);
  assert.equal(duplicate.body.alreadyAttending, true);
  assert.equal(duplicate.body.data.attendanceCount, 1);
  await secondUser.agent.post(`/api/events/${created.body.data.id}/attendance`).expect(201);
  const removed = await firstUser.agent.delete(`/api/events/${created.body.data.id}/attendance`).expect(200);
  assert.equal(removed.body.data.attendanceCount, 1);

  const ended = await admin.agent.post('/api/admin/events').send(eventPayload({ titleAr: 'فعالية منتهية', startsAt: new Date(Date.now() - 7200000).toISOString(), endsAt: new Date(Date.now() - 3600000).toISOString() })).expect(201);
  await admin.agent.post(`/api/admin/events/${ended.body.data.id}/publish`).expect(200);
  await secondUser.agent.post(`/api/events/${ended.body.data.id}/attendance`).expect(409, { error: { code: 'EVENT_ENDED', message: 'This event has ended' } });
});

test('admin can update, cancel, archive, and delete events while public users see only published status', async () => {
  const admin = await register('lifecycle-admin@example.com');
  const user = await register('lifecycle-user@example.com');
  await database.models.User.updateOne({ _id: admin.id }, { $set: { role: 'admin' } }, { runValidators: true });
  const created = await admin.agent.post('/api/admin/events').send(eventPayload({ titleAr: 'فعالية دورة الحياة' })).expect(201);
  const updated = await admin.agent.patch(`/api/admin/events/${created.body.data.id}`).send({ titleAr: 'فعالية محدثة' }).expect(200);
  assert.equal(updated.body.data.titleAr, 'فعالية محدثة');
  await admin.agent.post(`/api/admin/events/${created.body.data.id}/publish`).expect(200);
  await admin.agent.post(`/api/admin/events/${created.body.data.id}/cancel`).expect(200);
  await user.agent.get(`/api/events/${created.body.data.id}`).expect(404);
  const adminList = await admin.agent.get('/api/admin/events').query({ status: 'cancelled' }).expect(200);
  assert.ok(adminList.body.data.some(event => event.id === created.body.data.id));
  await admin.agent.post(`/api/admin/events/${created.body.data.id}/archive`).expect(200);
  await admin.agent.delete(`/api/admin/events/${created.body.data.id}`).expect(200);
  await admin.agent.get(`/api/admin/events/${created.body.data.id}`).expect(404);
});

test('event demo seed is repeatable and keeps its four Arabic demo records', async () => {
  const first = await seedEventsData(database.models);
  const second = await seedEventsData(database.models);
  assert.equal(first.data.total, 4);
  assert.equal(second.data.updated, 4);
  assert.equal(await database.models.Event.countDocuments({ seedKey: /^demo-event-/ }), 4);
  assert.equal(await database.models.Event.countDocuments({ seedKey: /^demo-event-/, status: 'published' }), 4);
});
