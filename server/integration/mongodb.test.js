import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';

async function eventually(check, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.fail('Database readiness did not reach expected state');
}

test('real mongod: initial failure, automatic connection, outage, and recovery', { timeout: 180000 }, async t => {
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_integration' } });
  const uri = mongo.getUri();
  await mongo.stop({ doCleanup: false });
  const database = createDatabase({ mongoUri: uri, mongoTimeoutMs: 500, mongoRetryMs: 300 });
  t.after(async () => { await database.stop(); await mongo.stop(); });
  const app = createApp({ isDatabaseReady: () => database.isReady() });
  await database.start();
  await request(app).get('/api/health').expect(503);
  await mongo.start(true);
  await eventually(() => database.isReady());
  await request(app).get('/api/health').expect(200, { status: 'ready', server: 'up', database: 'up' });
  await mongo.stop({ doCleanup: false });
  await request(app).get('/api/health').expect(503);
  await mongo.start(true);
  await eventually(() => database.isReady());
  await request(app).get('/api/health').expect(200);
});
