import test from 'node:test';
import assert from 'node:assert/strict';
import { checkJourneyWeather } from '../src/weatherApi.js';

test('real weather omits override and demo weather sends only the chosen scenario', async t => {
  const originalFetch = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (_path, options) => {
    bodies.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ success: true, available: true, status: 'good' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const selected = { date: '2026-09-22', startTime: '14:00', durationHours: 4 };
  await checkJourneyWeather(selected);
  await checkJourneyWeather({ ...selected, testWeather: 'poor' });
  assert.deepEqual(bodies[0], selected);
  assert.deepEqual(bodies[1], { ...selected, testWeather: 'poor' });
});
