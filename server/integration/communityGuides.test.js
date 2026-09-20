import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createAdminRepository } from '../src/repositories/adminRepository.js';
import { createEventRepository } from '../src/repositories/eventRepository.js';
import { createCommunityRepository } from '../src/repositories/communityRepository.js';
import { seedCommunityGuidesData } from '../src/services/seedCommunityGuidesData.js';

let mongo;
let database;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_community_guides' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  const authRepository = createAuthRepository(database.models);
  app = createApp({
    isDatabaseReady: () => database.isReady(), authRepository,
    adminRepository: createAdminRepository(database.models),
    eventRepository: createEventRepository(database.models),
    communityRepository: createCommunityRepository(database.models),
  });
});

after(async () => {
  await database?.stop();
  await mongo?.stop();
});

async function register(email) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/register').send({ displayName: email.split('@')[0], email, password: 'secure password 123' }).expect(201);
  return { agent, id: response.body.data.id };
}

function eventPayload(communityId = null) {
  const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  return {
    titleAr: 'فعالية المجتمع المحلي', descriptionAr: 'فعالية تجريبية مرتبطة بمرشد محلي.', category: 'cultural',
    locationName: 'البلدة القديمة', address: 'القدس', latitude: 31.778, longitude: 35.229,
    startsAt: startsAt.toISOString(), endsAt: new Date(startsAt.getTime() + 7200000).toISOString(), organizerName: 'QudsPath', communityId,
  };
}

test('community guides are server-protected, publish validation is enforced, and public event details include the guide', async () => {
  const admin = await register('community-admin@example.com');
  const user = await register('community-user@example.com');
  await database.models.User.updateOne({ _id: admin.id }, { $set: { role: 'admin' } }, { runValidators: true });

  await user.agent.get('/api/admin/communities').expect(403);
  const community = await admin.agent.post('/api/admin/communities').send({
    nameAr: 'الفن والحرف اليدوية', nameEn: 'Arts and Crafts', slug: 'arts-crafts-test', descriptionAr: 'مجتمع الحرف المحلية.', category: 'arts-crafts', locationName: 'سوق القدس', latitude: 31.78, longitude: 35.23,
  }).expect(201);
  const guide = await admin.agent.post('/api/admin/guides').send({ communityId: community.body.data.id, nameAr: 'سارة النجار', bioAr: 'مرشدة في الحرف اليدوية.', languages: ['ar'], expertise: ['الفخار'], isVerified: true }).expect(201);
  await admin.agent.patch(`/api/admin/communities/${community.body.data.id}`).send({ primaryGuideId: guide.body.data.id }).expect(200);

  const draftResponse = await admin.agent.post('/api/admin/events').send(eventPayload());
  assert.equal(draftResponse.status, 201, JSON.stringify(draftResponse.body));
  const draftWithoutCommunity = draftResponse;
  await admin.agent.post(`/api/admin/events/${draftWithoutCommunity.body.data.id}/publish`).expect(400, { error: { code: 'COMMUNITY_REQUIRED', message: 'A published event requires an active community and guide' } });

  const created = await admin.agent.post('/api/admin/events').send(eventPayload(community.body.data.id)).expect(201);
  await admin.agent.post(`/api/admin/events/${created.body.data.id}/publish`).expect(200);
  const details = await user.agent.get(`/api/events/${created.body.data.id}`).expect(200);
  assert.equal(details.body.data.community.nameAr, 'الفن والحرف اليدوية');
  assert.equal(details.body.data.guide.nameAr, 'سارة النجار');
  assert.equal(details.body.data.guide.contactEmail, undefined);

  const communities = await user.agent.get('/api/communities').expect(200);
  assert.ok(communities.body.data.some(item => item.id === community.body.data.id));
  const communityEvents = await user.agent.get(`/api/communities/${community.body.data.id}/events`).expect(200);
  assert.equal(communityEvents.body.data[0].id, created.body.data.id);
  const guideDetails = await user.agent.get(`/api/communities/${community.body.data.id}/guide`).expect(200);
  assert.equal(guideDetails.body.data.nameAr, 'سارة النجار');
});

test('default community migration is idempotent and links legacy events without deleting attendance', async () => {
  const first = await seedCommunityGuidesData(database.models);
  const event = await database.models.Event.create({
    titleAr: 'فعالية قديمة', descriptionAr: 'فعالية بلا مجتمع قبل الترحيل.', category: 'historical', locationName: 'القدس', address: 'القدس', latitude: 31.778, longitude: 35.229,
    startsAt: new Date(Date.now() + 86400000), endsAt: new Date(Date.now() + 90000000), organizerName: 'Legacy', status: 'draft', communityId: null,
  });
  const attendance = await database.models.EventAttendance.create({ eventId: event._id, userId: (await database.models.User.findOne())._id });
  const second = await seedCommunityGuidesData(database.models);
  const migrated = await database.models.Event.findById(event._id).lean();
  assert.equal(first.data.communityId, second.data.communityId);
  assert.equal(second.data.eventsLinked, 1);
  assert.equal(String(migrated.communityId), first.data.communityId);
  assert.ok(await database.models.EventAttendance.exists({ _id: attendance._id }));
  assert.equal(await database.models.Community.countDocuments({ slug: 'heritage-history' }), 1);
  assert.equal(await database.models.CommunityGuide.countDocuments({ nameAr: 'ليان الخطيب' }), 1);
});
