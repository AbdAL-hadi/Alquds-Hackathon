import { apiClient } from './apiClient.js';

export function checkJourneyWeather({ date, startTime, durationHours, testWeather }) {
  return apiClient('/weather/journey', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, startTime, durationHours, ...(testWeather ? { testWeather } : {}) }), timeoutMs: 10000,
  });
}
