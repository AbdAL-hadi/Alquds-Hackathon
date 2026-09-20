const DEMO_WEATHER = Object.freeze({
  good: Object.freeze({
    weather: { minTemperature: 20, maxTemperature: 25, minApparentTemperature: 20, maxApparentTemperature: 25, maxPrecipitationProbability: 10, totalPrecipitation: 0, maxWindSpeed: 12, maxWindGust: 18, dominantCondition: 'clear' },
    reasons: [],
  }),
  caution: Object.freeze({
    weather: { minTemperature: 24, maxTemperature: 31, minApparentTemperature: 25, maxApparentTemperature: 32, maxPrecipitationProbability: 45, totalPrecipitation: 0.4, maxWindSpeed: 24, maxWindGust: 32, dominantCondition: 'drizzle' },
    reasons: [{ code: 'RAIN_PROBABILITY', value: 45 }, { code: 'RAIN_EXPECTED', value: 0.4 }],
  }),
  poor: Object.freeze({
    weather: { minTemperature: 17, maxTemperature: 20, minApparentTemperature: 16, maxApparentTemperature: 19, maxPrecipitationProbability: 85, totalPrecipitation: 5.2, maxWindSpeed: 26, maxWindGust: 40, dominantCondition: 'rain' },
    reasons: [{ code: 'HIGH_RAIN_PROBABILITY', value: 85 }, { code: 'RAIN_EXPECTED', value: 5.2 }],
  }),
});

function period(date, startTime, durationHours) {
  const end = new Date(Date.parse(`${date}T${startTime}:00Z`) + durationHours * 3600000);
  const endDate = end.toISOString().slice(0, 10);
  return { date, startTime, endTime: end.toISOString().slice(11, 16), durationHours, ...(endDate !== date ? { endDate } : {}) };
}

function suggestedStart(startTime, durationHours) {
  for (const hour of [9, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
    const candidate = `${String(hour).padStart(2, '0')}:00`;
    if (candidate !== startTime && hour + durationHours <= 21) return candidate;
  }
  return null;
}

export function getDemoJourneyWeather({ date, startTime, durationHours, testWeather }) {
  const fixture = DEMO_WEATHER[testWeather];
  const suggestionStart = testWeather === 'poor' ? suggestedStart(startTime, durationHours) : null;
  const suggestedPeriod = suggestionStart ? period(date, suggestionStart, durationHours) : null;
  return {
    success: true, available: true, demoMode: true, status: testWeather,
    period: period(date, startTime, durationHours), weather: { ...fixture.weather },
    reasons: fixture.reasons.map(reason => ({ ...reason })),
    suggestion: suggestedPeriod ? {
      date: suggestedPeriod.date, startTime: suggestedPeriod.startTime, endTime: suggestedPeriod.endTime,
      status: 'good', weather: { ...DEMO_WEATHER.good.weather },
    } : null,
  };
}
