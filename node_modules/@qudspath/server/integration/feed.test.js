import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createFeedRepository } from '../src/repositories/feedRepository.js';
import { createJourneyRepository } from '../src/repositories/journeyRepository.js';
import { createPassportRepository } from '../src/repositories/passportRepository.js';
import { createPlaceRepository } from '../src/repositories/placeRepository.js';
import { createCloudinaryStorage } from '../src/services/mediaStorage.js';
import { seedDemoData } from '../src/services/seedDemoData.js';

let mongo;
let database;
let app;
let noStorageApp;
let storage;
let owner;
let other;
let journey;
let firstPlace;
let outsidePlace;

const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const journeyInput = {
  selectedDate: '2026-09-12',
  startLocation: 'Damascus Gate',
  availableHours: 2,
  budgetMinor: 5000,
  preferredLanguage: 'ar',
  interests: ['walking', 'culture'],
  accessibilityRequirements: [],
  pace: 'balanced',
};

function repositories() {
  return {
    authRepository: createAuthRepository(database.models),
    feedRepository: createFeedRepository(database.models),
    journeyRepository: createJourneyRepository(database.models),
    passportRepository: createPassportRepository(database.models),
    placeRepository: createPlaceRepository(database.models),
  };
}

async function register(agent, email, displayName) {
  return agent.post('/api/auth/register').send({ displayName, email, password: 'secure password 123' }).expect(201);
}

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_feed' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedDemoData(database.models);
  storage = {
    isConfigured: true,
    uploads: [],
    deleted: [],
    async upload(file) {
      this.uploads.push({ mimetype: file.mimetype, size: file.size });
      return { imageUrl: `https://cdn.example.test/feed-${this.uploads.length}.jpg`, storagePublicId: `feed-${this.uploads.length}` };
    },
    async delete(publicId) {
      if (publicId) this.deleted.push(publicId);
    },
  };
  const repos = repositories();
  app = createApp({ isDatabaseReady: () => database.isReady(), ...repos, mediaStorage: storage, adminApiToken: 'feed-admin-token' });
  noStorageApp = createApp({
    isDatabaseReady: () => database.isReady(),
    ...repos,
    mediaStorage: createCloudinaryStorage({ mediaProvider: 'cloudinary' }),
    adminApiToken: 'feed-admin-token',
  });

  owner = request.agent(app);
  const registered = await register(owner, 'feed-owner@example.com', 'Feed Owner');
  const createdJourney = await owner.post('/api/journeys').send(journeyInput).expect(201);
  journey = createdJourney.body.data;
  firstPlace = journey.orderedStops[0].placeId;
  outsidePlace = (await database.models.Place.findOne({ _id: { $nin: journey.orderedStops.map(stop => stop.placeId) } }).lean())._id.toString();
  assert(registered.body.data.id);
  other = request.agent(app);
  await register(other, 'feed-other@example.com', 'Other Explorer');
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

test('unauthenticated upload is rejected before parsing the file', async () => {
  await request(app).post('/api/feed/posts').attach('image', validPng, { filename: 'stop.png', contentType: 'image/png' }).expect(401, {
    error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' },
  });
});

test('authenticated upload succeeds with safe public data and journey/place links', async () => {
  const response = await owner.post('/api/feed/posts')
    .field('caption', 'A quiet moment in the Old City')
    .field('journeyId', journey.id)
    .field('placeId', firstPlace)
    .attach('image', validPng, { filename: 'stop.png', contentType: 'image/png' })
    .expect(201);
  assert.match(response.body.data.imageUrl, /^https:\/\/cdn\.example\.test/);
  assert.equal(response.body.data.caption, 'A quiet moment in the Old City');
  assert.equal(response.body.data.author.displayName, 'Feed Owner');
  assert.equal(response.body.data.place.id, firstPlace);
  assert.equal(response.body.data.journey.id, journey.id);
  assert.equal('email' in response.body.data.author, false);
  assert.equal('passwordHash' in response.body.data, false);
  assert.equal(storage.uploads.length, 1);
});

test('invalid image types, extensions, and files over 5 MB are rejected', async () => {
  await owner.post('/api/feed/posts').attach('image', Buffer.from('not an image'), { filename: 'note.txt', contentType: 'text/plain' }).expect(400, {
    error: { code: 'INVALID_IMAGE_TYPE', message: 'Only JPEG, PNG, and WebP images are allowed' },
  });
  await owner.post('/api/feed/posts').attach('image', Buffer.concat([validPng, Buffer.alloc(5 * 1024 * 1024)]), { filename: 'large.png', contentType: 'image/png' }).expect(413, {
    error: { code: 'FILE_TOO_LARGE', message: 'Image must be 5 MB or smaller' },
  });
});

test('missing storage configuration returns a clean error without creating a post', async () => {
  const noStorageOwner = request.agent(noStorageApp);
  await noStorageOwner.post('/api/auth/login').send({ email: 'feed-owner@example.com', password: 'secure password 123' }).expect(200);
  await noStorageOwner.post('/api/feed/posts').attach('image', validPng, { filename: 'stop.png', contentType: 'image/png' }).expect(503, {
    error: { code: 'MEDIA_STORAGE_NOT_CONFIGURED', message: 'Photo storage is not configured' },
  });
  assert.equal(await database.models.FeedPost.countDocuments({ imageUrl: /cdn\.example/ }), 1);
});

test('journey ownership and journey/place linking are enforced', async () => {
  await other.post('/api/feed/posts').field('journeyId', journey.id).field('placeId', firstPlace)
    .attach('image', validPng, { filename: 'stop.png', contentType: 'image/png' }).expect(404, {
      error: { code: 'JOURNEY_NOT_FOUND', message: 'Journey not found' },
    });
  await owner.post('/api/feed/posts').field('journeyId', journey.id).field('placeId', outsidePlace)
    .attach('image', validPng, { filename: 'outside.png', contentType: 'image/png' }).expect(400, {
      error: { code: 'PLACE_NOT_IN_JOURNEY', message: 'Place is not part of the selected journey' },
    });
});

test('public feed paginates newest posts, hides private posts, and returns no private user data', async () => {
  await owner.post('/api/feed/posts').field('caption', 'Second post')
    .attach('image', validPng, { filename: 'second.png', contentType: 'image/png' }).expect(201);
  const privatePost = await database.models.FeedPost.create({
    authorId: (await database.models.User.findOne({ normalizedEmail: 'feed-owner@example.com' }).lean())._id,
    imageUrl: 'https://cdn.example.test/private.jpg',
    visibility: 'private',
    status: 'published',
  });
  const page = await request(app).get('/api/feed?page=1&limit=1').expect(200);
  assert.equal(page.body.data.length, 1);
  assert.equal(page.body.meta.page, 1);
  assert.equal(page.body.meta.limit, 1);
  assert.equal(page.body.meta.hasMore, true);
  assert.equal('email' in page.body.data[0].author, false);
  assert.equal('passwordHash' in page.body.data[0], false);
  await request(app).get(`/api/feed/posts/${privatePost._id}`).expect(404);
});

test('owner can delete, another user cannot, and admin deletion is protected', async () => {
  const created = await owner.post('/api/feed/posts').attach('image', validPng, { filename: 'owner.png', contentType: 'image/png' }).expect(201);
  const postId = created.body.data.id;
  await other.delete(`/api/feed/posts/${postId}`).expect(403, {
    error: { code: 'FEED_POST_FORBIDDEN', message: 'You cannot delete this post' },
  });
  await owner.delete(`/api/feed/posts/${postId}`).expect(200);
  assert(storage.deleted.includes('feed-3'));

  const adminPost = await owner.post('/api/feed/posts').attach('image', validPng, { filename: 'admin.png', contentType: 'image/png' }).expect(201);
  await request(app).delete(`/api/feed/posts/${adminPost.body.data.id}`).set('X-Admin-Token', 'feed-admin-token').expect(200);
  await request(app).delete(`/api/feed/posts/${adminPost.body.data.id}`).set('X-Admin-Token', 'wrong-token').expect(401);
  assert.equal(await database.models.FeedPost.exists({ _id: new mongoose.Types.ObjectId(adminPost.body.data.id) }), null);
});
