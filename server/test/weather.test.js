import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createWeatherService } from '../src/services/weatherService.js';
import { evaluateJourneyWeather, suggestBetterTime, weatherCondition } from '../src/services/weatherSuitabilityService.js';

function forecast(overrides = {}) {
  const time = [];
  for (const date of ['2026-09-22', '2026-09-23']) for (let hour = 0; hour < 24; hour++) time.push(`${date}T${String(hour).padStart(2, '0')}:00`);
  const base = { time, temperature_2m: 23, apparent_temperature: 24, precipitation_probability: 5, precipitation: 0, rain: 0, weather_code: 0, wind_speed_10m: 10, wind_gusts_10m: 15 };
  return Object.fromEntries(Object.entries(base).map(([key, value]) => [key, key === 'time' ? value : Array.from({ length: time.length }, (_, index) => overrides[key]?.[index] ?? value)]));
}
function setHours(hourly, field, hours, value) { for (const hour of hours) hourly[field][hour] = value; }
const evaluate = (hourly, start = '14:00', duration = 4) => evaluateJourneyWeather(hourly, '2026-09-22', start, duration);

test('WMO codes classify severe conditions independently of rain probability', () => {
  assert.equal(weatherCondition(82), 'heavy_rain');
  assert.equal(weatherCondition(95), 'thunderstorm');
  assert.equal(weatherCondition(48), 'fog');
  assert.equal(weatherCondition(71), 'snow');
  const hourly = forecast(); setHours(hourly, 'weather_code', [16], 95);
  assert.equal(evaluate(hourly).status, 'poor');
});

test('whole journey catches rain, heat, cold, wind, and varying conditions', () => {
  const good = forecast(); assert.equal(evaluate(good).status, 'good');
  const rain = forecast(); setHours(rain, 'precipitation_probability', [17], 75);
  assert.equal(evaluate(rain).status, 'poor');
  assert.equal(evaluate(rain).weather.maxPrecipitationProbability, 75);
  const caution = forecast(); setHours(caution, 'precipitation_probability', [15], 45);
  assert.equal(evaluate(caution).status, 'caution');
  const hot = forecast(); setHours(hot, 'apparent_temperature', [16], 36);
  assert.equal(evaluate(hot).status, 'poor');
  const cold = forecast(); setHours(cold, 'apparent_temperature', [16], 4);
  assert.equal(evaluate(cold).status, 'poor');
  const wind = forecast(); setHours(wind, 'wind_gusts_10m', [16], 52);
  assert.equal(evaluate(wind).status, 'poor');
  const drizzle = forecast(); setHours(drizzle, 'weather_code', [16], 51);
  assert.equal(evaluate(drizzle).status, 'caution');
  assert.equal(evaluate(rain, '16:00', 1).status, 'poor');
  assert.equal(evaluate(rain, '17:00', 1).status, 'good');
  const rainfall = forecast(); setHours(rainfall, 'precipitation', [18], 3);
  assert.equal(evaluate(rainfall).weather.totalPrecipitation, 3);
  assert.equal(evaluate(rainfall).status, 'poor');
});

test('suggestions preserve duration and favor same-day good periods; none if all poor', () => {
  const hourly = forecast(); setHours(hourly, 'precipitation_probability', [14, 15, 16, 17], 80);
  const selected = evaluate(hourly);
  const suggestion = suggestBetterTime(hourly, '2026-09-22', '14:00', 4, selected);
  assert.equal(suggestion.date, '2026-09-22');
  assert.equal(suggestion.status, 'good');
  assert.equal(Number(suggestion.endTime.slice(0, 2)) - Number(suggestion.startTime.slice(0, 2)), 4);
  const allPoor = forecast({ precipitation_probability: Array(48).fill(80) });
  assert.equal(suggestBetterTime(allPoor, '2026-09-22', '14:00', 4, evaluate(allPoor)), null);
  const nextDay = forecast({ precipitation_probability: [...Array(24).fill(80), ...Array(24).fill(5)] });
  assert.equal(suggestBetterTime(nextDay, '2026-09-22', '14:00', 4, evaluate(nextDay)).date, '2026-09-23');
});

test('weather endpoint validates requests and uses one provider call with graceful failures', async () => {
  let calls = 0;
  const fixedNow = () => Date.parse('2026-09-20T12:00:00Z');
  const service = createWeatherService({ now: fixedNow, fetchImpl: async url => { calls++; assert.equal(url.searchParams.get('latitude'), '31.7683'); assert.equal(url.searchParams.get('timezone'), 'Asia/Jerusalem'); return { ok: true, json: async () => ({ hourly: forecast() }) }; } });
  const app = createApp({ isDatabaseReady: () => false, weatherService: service });
  assert.equal((await request(app).post('/api/weather/journey').send({ startTime: '99:00', durationHours: 30 })).status, 400);
  for (const body of [
    { startTime: '14:00', durationHours: 4 },
    { date: '2026-09-22', startTime: '25:00', durationHours: 4 },
    { date: '2026-09-22', startTime: '14:00', durationHours: 0 },
    { date: '2026-02-30', startTime: '14:00', durationHours: 4 },
  ]) assert.equal((await request(app).post('/api/weather/journey').send(body)).status, 400);
  const response = await request(app).post('/api/weather/journey').send({ date: '2026-09-22', startTime: '14:00', durationHours: 4 });
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'good');
  assert.equal((await service.getJourneyWeather({ date: '2026-09-22', startTime: '14:00', durationHours: 4 })).status, 'good');
  await service.getJourneyWeather({ date: '2026-09-22', startTime: '15:00', durationHours: 2 });
  assert.equal(calls, 1);
  assert.equal((await service.getJourneyWeather({ date: '2026-12-22', startTime: '14:00', durationHours: 4 })).reason, 'FORECAST_NOT_AVAILABLE');
  assert.equal((await service.getJourneyWeather({ date: '2026-09-23', startTime: '22:00', durationHours: 2 })).reason, 'FORECAST_NOT_AVAILABLE');
  const failed = createWeatherService({ now: fixedNow, fetchImpl: async () => { throw new Error('offline'); } });
  assert.equal((await failed.getJourneyWeather({ date: '2026-09-22', startTime: '14:00', durationHours: 4 })).reason, 'WEATHER_SERVICE_UNAVAILABLE');
  const malformed = createWeatherService({ now: fixedNow, fetchImpl: async () => ({ ok: true, json: async () => ({ hourly: {} }) }) });
  assert.equal((await malformed.getJourneyWeather({ date: '2026-09-22', startTime: '14:00', durationHours: 4 })).reason, 'WEATHER_SERVICE_UNAVAILABLE');
  const timedOut = createWeatherService({ now: fixedNow, fetchImpl: async () => { throw new DOMException('Timed out', 'TimeoutError'); } });
  assert.equal((await timedOut.getJourneyWeather({ date: '2026-09-22', startTime: '14:00', durationHours: 4 })).reason, 'WEATHER_SERVICE_UNAVAILABLE');
});

test('development demo scenarios are deterministic and never call the provider', async () => {
  const priorEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  let providerCalls = 0;
  const app = createApp({ isDatabaseReady: () => false, weatherService: { async getJourneyWeather() { providerCalls++; return { success: true, available: false, reason: 'FORECAST_NOT_AVAILABLE' }; } } });
  if (priorEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = priorEnv;
  const selected = { date: '2026-09-22', startTime: '14:00', durationHours: 4 };
  for (const status of ['good', 'caution', 'poor']) {
    const response = await request(app).post('/api/weather/journey').send({ ...selected, testWeather: status });
    assert.equal(response.status, 200);
    assert.equal(response.body.demoMode, true);
    assert.equal(response.body.status, status);
    assert.deepEqual(response.body.period, { ...selected, endTime: '18:00' });
    assert.equal(response.body.suggestion === null, status !== 'poor');
    if (status === 'poor') {
      assert.equal(response.body.suggestion.startTime, '09:00');
      assert.equal(response.body.suggestion.endTime, '13:00');
      assert.equal(response.body.suggestion.date, selected.date);
    }
  }
  const longJourney = await request(app).post('/api/weather/journey').send({ date: selected.date, startTime: '09:00', durationHours: 12, testWeather: 'poor' });
  assert.equal(longJourney.body.suggestion.startTime, '08:00');
  assert.equal(longJourney.body.suggestion.endTime, '20:00');
  assert.equal((await request(app).post('/api/weather/journey').send({ ...selected, testWeather: 'storm' })).status, 400);
  assert.equal(providerCalls, 0);
  const real = await request(app).post('/api/weather/journey').send(selected);
  assert.equal(real.body.reason, 'FORECAST_NOT_AVAILABLE');
  assert.equal(real.body.demoMode, undefined);
  assert.equal(providerCalls, 1);
});

test('production rejects demo override and keeps normal weather path available', async () => {
  const priorEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let providerCalls = 0;
  const app = createApp({ isDatabaseReady: () => false, weatherService: { async getJourneyWeather() { providerCalls++; return { success: true, available: false, reason: 'FORECAST_NOT_AVAILABLE' }; } } });
  if (priorEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = priorEnv;
  const selected = { date: '2026-09-22', startTime: '14:00', durationHours: 4 };
  const rejected = await request(app).post('/api/weather/journey').send({ ...selected, testWeather: 'poor' });
  assert.equal(rejected.status, 403);
  assert.equal(rejected.body.error.code, 'WEATHER_DEMO_DISABLED');
  assert.equal(providerCalls, 0);
  const real = await request(app).post('/api/weather/journey').send(selected);
  assert.equal(real.status, 200);
  assert.equal(providerCalls, 1);
});

test('an unspecified runtime does not silently enable demo weather', async () => {
  const priorEnv = process.env.NODE_ENV;
  delete process.env.NODE_ENV;
  const app = createApp({ isDatabaseReady: () => false, weatherService: { async getJourneyWeather() { throw new Error('Provider should not be called'); } } });
  if (priorEnv !== undefined) process.env.NODE_ENV = priorEnv;
  const response = await request(app).post('/api/weather/journey').send({ date: '2026-09-22', startTime: '14:00', durationHours: 4, testWeather: 'poor' });
  assert.equal(response.status, 403);
});
