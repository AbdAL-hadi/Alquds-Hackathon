import test from 'node:test';
import assert from 'node:assert/strict';
import { createAiRecommendationService, FALLBACK_WARNING, validateAiRecommendation } from '../src/services/aiRecommendationService.js';

const candidates = [
  { id: '000000000000000000000001', slug: 'first', name: { en: 'First' }, category: 'landmark', interests: ['walking'], visitMinutes: 15, costMinor: 0, accessibilityStatus: 'verified_accessible' },
  { id: '000000000000000000000002', slug: 'second', name: { en: 'Second' }, category: 'market', interests: ['culture'], visitMinutes: 20, costMinor: 0, accessibilityStatus: 'unknown' },
];

test('AI recommendation validation rejects unknown IDs and removes duplicate valid IDs', () => {
  const duplicate = validateAiRecommendation({
    placeIds: [candidates[1].id, candidates[1].id, candidates[0].id],
    reason: 'A concise route',
    warnings: ['Opening hours can change'],
  }, candidates);
  assert.equal(duplicate.valid, true);
  assert.deepEqual(duplicate.placeIds, [candidates[1].id, candidates[0].id]);

  const invalid = validateAiRecommendation({ placeIds: ['000000000000000000000099'] }, candidates);
  assert.equal(invalid.valid, false);
  assert.equal(invalid.placeIds.length, 0);
});

test('missing Gemini key always uses the deterministic planner and never calls fetch', async () => {
  let calls = 0;
  const service = createAiRecommendationService({ aiProvider: 'gemini', geminiApiKey: '' }, {
    fetchImpl: async () => { calls += 1; throw new Error('must not run'); },
  });
  const result = await service.rankCandidates({ preferences: { interests: ['walking'] }, candidates });
  assert.equal(result.source, 'rules');
  assert.equal(calls, 0);
  assert.deepEqual(result.warnings, [FALLBACK_WARNING]);
});

test('AI timeout falls back without exposing provider errors', async () => {
  const service = createAiRecommendationService({
    aiProvider: 'gemini', geminiApiKey: 'test-key', aiTimeoutMs: 5,
  }, {
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('provider timeout with secret')), { once: true });
    }),
  });
  const result = await service.rankCandidates({ preferences: { interests: ['walking'] }, candidates });
  assert.equal(result.source, 'rules');
  assert.deepEqual(result.warnings, [FALLBACK_WARNING]);
});

test('Gemini JSON response contains only a validated candidate selection contract', async () => {
  let prompt = '';
  const service = createAiRecommendationService({
    aiProvider: 'gemini', geminiApiKey: 'test-key', geminiModel: 'test-model', aiTimeoutMs: 100,
  }, {
    fetchImpl: async (_url, options) => {
      prompt = JSON.parse(options.body).contents[0].parts[0].text;
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ placeIds: [candidates[0].id], reason: 'Good fit', warnings: [] }) }] } }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });
  const result = await service.rankCandidates({ preferences: { interests: ['walking'] }, candidates });
  assert.equal(result.source, 'ai');
  assert.equal(validateAiRecommendation(result.result, candidates).valid, true);
  assert.doesNotMatch(prompt.slice(prompt.indexOf('Candidates:')), /coordinates|https?:\/\//i);
  assert.match(prompt, /Return strict JSON only/);
});
