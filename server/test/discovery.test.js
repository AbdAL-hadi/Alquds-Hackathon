import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { normalizeHeritageVisionResult } from '../src/services/heritageVisionService.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43]);
const JOURNEY_ID = '507f1f77bcf86cd799439011';
const STOP_ID = '507f1f77bcf86cd799439012';

function appWith({ service, repository, ready = true } = {}) {
  const hasService = arguments[0] && Object.prototype.hasOwnProperty.call(arguments[0], 'service');
  return createApp({
    isDatabaseReady: async () => ready,
    journeyRepository: repository || {
      async findById() {
        return { data: { id: JOURNEY_ID, sessionId: 'guest-session', orderedStops: [{ placeId: STOP_ID, name: { en: 'Damascus Gate', ar: 'باب العامود' } }], interests: ['history'] } };
      },
    },
    heritageVisionService: hasService ? service : {
      async analyzeHeritageImage({ imageBuffer, mimeType, context }) {
        return {
          status: 'identified',
          matchType: 'category',
          category: 'gate',
          subject: { en: context.currentStop?.name?.en || 'Gate', ar: context.currentStop?.name?.ar || 'باب' },
          confidence: 0.74,
          confidenceLabel: 'possible',
          observations: ['Stone gate is visible'],
          explanation: { en: `${mimeType} ${imageBuffer.length}`, ar: 'تحليل تجريبي' },
          heritageRelevance: { en: 'Gateways shape Old City heritage.', ar: 'الأبواب جزء من تراث المدينة القديمة.' },
          visibleText: [],
          limitations: ['Verify locally'],
          retakeHint: { en: 'Capture the full gate.', ar: 'صوّر الباب كاملاً.' },
        };
      },
    },
  });
}

function validUpload(agent = request(appWith())) {
  return agent.post('/api/discovery/analyze')
    .field('journeyId', JOURNEY_ID)
    .field('currentStopId', STOP_ID)
    .field('sessionId', 'guest-session')
    .field('latitude', '31.778')
    .field('longitude', '35.235')
    .field('preferredLanguage', 'en')
    .attach('image', PNG, { filename: 'scene.png', contentType: 'image/png' });
}

test('POST /api/discovery/analyze analyzes one in-memory image with journey context', async () => {
  let call;
  const app = appWith({
    service: {
      async analyzeHeritageImage(input) {
        call = input;
        return { status: 'identified', category: 'gate', subject: { en: '<b>Damascus Gate</b>', ar: 'باب العامود' }, confidence: 0.8 };
      },
    },
  });
  const response = await validUpload(request(app)).expect(200);
  assert.equal(call.mimeType, 'image/png');
  assert.equal(call.imageBuffer.equals(PNG), true);
  assert.equal(call.context.currentStop.name.en, 'Damascus Gate');
  assert.equal(response.body.data.subject.en, 'Damascus Gate');
  assert.equal(response.body.data.status, 'uncertain');
  assert.equal(response.body.data.confidenceLabel, 'possible');
  assert.ok(response.body.data.confidence < 0.8);
});

test('discovery endpoint validates required image, type, signature, coordinates, and DB readiness', async () => {
  const app = appWith();
  await request(app).post('/api/discovery/analyze').field('latitude', '31').field('longitude', '35').expect(400, { error: { code: 'IMAGE_REQUIRED', message: 'An image is required' } });
  await request(app).post('/api/discovery/analyze').attach('image', Buffer.from('txt'), { filename: 'x.txt', contentType: 'text/plain' }).expect(400);
  await request(app).post('/api/discovery/analyze').field('latitude', '31').field('longitude', '35').attach('image', JPG, { filename: 'x.png', contentType: 'image/png' }).expect(400);
  await request(app).post('/api/discovery/analyze').field('latitude', '100').field('longitude', '35').attach('image', PNG, { filename: 'x.png', contentType: 'image/png' }).expect(400, { error: { code: 'INVALID_LOCATION', message: 'Invalid location coordinates' } });
  await validUpload(request(appWith({ ready: false }))).expect(503, { error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable' } });
});

test('discovery endpoint enforces guest journey ownership and hides provider failures', async () => {
  const forbidden = appWith({
    repository: { async findById() { return { data: { id: JOURNEY_ID, sessionId: 'other-session', orderedStops: [] } }; } },
  });
  await validUpload(request(forbidden)).expect(403, { error: { code: 'DISCOVERY_FORBIDDEN', message: 'You cannot analyze this journey' } });

  const failed = appWith({ service: { async analyzeHeritageImage() { throw new Error('secret provider stack'); } } });
  await validUpload(request(failed)).expect(502, { error: { code: 'VISION_ANALYSIS_FAILED', message: 'Vision analysis failed' } });

  const missing = appWith({ service: null });
  await validUpload(request(missing)).expect(503, { error: { code: 'VISION_NOT_CONFIGURED', message: 'Vision provider is not configured' } });
});

test('vision result normalization is conservative and strips markup', () => {
  const result = normalizeHeritageVisionResult({ status: 'made-up', category: 'bad', subject: { en: '<img>Unknown' }, confidence: 4, observations: Array(10).fill('<b>x</b>') });
  assert.equal(result.status, 'uncertain');
  assert.equal(result.category, 'other');
  assert.equal(result.subject.en, 'Unknown');
  assert.equal(result.confidence, 1);
  assert.equal(result.observations.length, 6);
});

test('vision normalization downranks conflicting Old City gate identifications', () => {
  const result = normalizeHeritageVisionResult({
    status: 'identified',
    matchType: 'exact',
    category: 'gate',
    subject: { en: 'Jaffa Gate / Bab al-Khalil', ar: 'باب الخليل' },
    confidence: 1,
    confidenceLabel: 'high',
    explanation: { en: 'This is Jaffa Gate.', ar: 'هذه بوابة يافا.' },
    limitations: [],
  }, {
    currentStop: { name: { en: 'Damascus Gate / Bab al-Amud', ar: 'باب العامود' } },
  });

  assert.equal(result.status, 'uncertain');
  assert.equal(result.matchType, 'category');
  assert.equal(result.subject.en, 'Historic Old City gate - exact name uncertain');
  assert.equal(result.confidenceLabel, 'uncertain');
  assert.ok(result.confidence <= 0.34);
  assert.match(result.limitations.join(' '), /confused this Old City gate/);
});


