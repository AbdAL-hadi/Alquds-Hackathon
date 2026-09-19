import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createAuthRouter } from '../src/routes/auth.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createOptionalAuthMiddleware, requireAuth, requireRole } from '../src/middleware/auth.js';

let mongo;
let database;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_authorization' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  const authRepository = createAuthRepository(database.models);
  app = express();
  app.use(express.json());
  app.use(createOptionalAuthMiddleware(authRepository));
  app.use('/api/auth', createAuthRouter({ isDatabaseReady: () => database.isReady(), authRepository }));
  app.post('/test/user', requireAuth, requireRole('user'), (req, res) => res.status(200).json({ data: { role: req.auth.role } }));
  app.post('/test/guide', requireAuth, requireRole('tour_guide'), (req, res) => res.status(200).json({ data: { role: req.auth.role } }));
  app.post('/test/guide-or-admin', requireAuth, requireRole('tour_guide', 'admin'), (req, res) => res.status(200).json({ data: { role: req.auth.role } }));
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

async function registerAgent(email) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/register').send({
    displayName: email.split('@')[0],
    email,
    password: 'secure password 123',
  }).expect(201);
  return { agent, userId: response.body.data.id };
}

async function setRole(email, role) {
  await database.models.User.updateOne({ normalizedEmail: email }, { $set: { role } }, { runValidators: true });
}

test('requireRole stays behind requireAuth for unauthenticated requests', async () => {
  await request(app).post('/test/guide').expect(401, {
    error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' },
  });
});

test('user role cannot access tour guide route or override role from request data', async () => {
  const { agent } = await registerAgent('role-user@example.com');
  await agent.post('/test/guide')
    .query({ role: 'tour_guide' })
    .send({ role: 'tour_guide', guideProfile: { verificationStatus: 'verified' } })
    .expect(403, {
      error: { code: 'INSUFFICIENT_ROLE', message: 'Insufficient role' },
    });
});

test('tour guide role passes tour guide authorization', async () => {
  const { agent } = await registerAgent('role-guide@example.com');
  await setRole('role-guide@example.com', 'tour_guide');
  const response = await agent.post('/test/guide').expect(200);
  assert.equal(response.body.data.role, 'tour_guide');
});

test('admin only passes when admin is explicitly allowed', async () => {
  const { agent } = await registerAgent('role-admin@example.com');
  await setRole('role-admin@example.com', 'admin');
  await agent.post('/test/guide').expect(403, {
    error: { code: 'INSUFFICIENT_ROLE', message: 'Insufficient role' },
  });
  const response = await agent.post('/test/guide-or-admin').expect(200);
  assert.equal(response.body.data.role, 'admin');
});

test('legacy user with no stored role behaves as user', async () => {
  const email = 'role-legacy@example.com';
  const { agent } = await registerAgent(email);
  await database.models.User.collection.updateOne({ normalizedEmail: email }, { $unset: { role: '' } });
  const userRoute = await agent.post('/test/user').expect(200);
  assert.equal(userRoute.body.data.role, 'user');
  await agent.post('/test/guide').expect(403, {
    error: { code: 'INSUFFICIENT_ROLE', message: 'Insufficient role' },
  });
});

test('session for a deleted user is handled as unauthenticated', async () => {
  const { agent, userId } = await registerAgent('role-deleted@example.com');
  await database.models.User.deleteOne({ _id: userId });
  await agent.post('/test/user').expect(401, {
    error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' },
  });
});
