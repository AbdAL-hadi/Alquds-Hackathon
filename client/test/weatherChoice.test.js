import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseWeatherTime } from '../src/weatherChoice.js';

test('suggested time changes only date and start time; keeping time preserves everything', () => {
  const original = {
    selectedDate: '2026-09-22', startTime: '14:00', availableHours: 4,
    startLocation: 'Jaffa Gate', destinationCoordinates: { longitude: 35.23652, latitude: 31.78002 },
    interests: ['history'], accessibilityRequirements: ['step_free'],
    preferredLanguage: 'ar', pace: 'balanced', budgetMinor: 5000,
  };
  const suggested = chooseWeatherTime(original, { date: '2026-09-23', startTime: '09:00', endTime: '13:00' });
  assert.deepEqual(suggested, { ...original, selectedDate: '2026-09-23', startTime: '09:00' });
  assert.deepEqual(chooseWeatherTime(original), original);
  assert.deepEqual(original, { ...suggested, selectedDate: '2026-09-22', startTime: '14:00' });
});
