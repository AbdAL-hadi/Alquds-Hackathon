export const WEATHER_RULES = Object.freeze({
  rainProbabilityCaution: 30, rainProbabilityPoor: 60,
  precipitationCautionMm: 0.2, precipitationPoorMm: 2,
  apparentTempHotCaution: 32, apparentTempHotPoor: 35,
  apparentTempColdCaution: 8, apparentTempColdPoor: 5,
  windSpeedCautionKmh: 30, windGustPoorKmh: 50,
  tourismStartHour: 8, tourismEndHour: 21,
});

export function weatherCondition(code) {
  if (code === 0) return 'clear';
  if ([1, 2, 3].includes(code)) return 'partly_cloudy';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 56, 57].includes(code)) return 'drizzle';
  if ([61, 63, 80, 81].includes(code)) return 'rain';
  if ([65, 66, 67, 82].includes(code)) return 'heavy_rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 99].includes(code)) return 'thunderstorm';
  return 'unknown';
}

const FIELDS = ['temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation', 'rain', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m'];
export const WEATHER_FIELDS = Object.freeze(FIELDS);

function max(values) { return Math.max(...values); }
function min(values) { return Math.min(...values); }
function round(value) { return Math.round(value * 10) / 10; }

export function evaluateJourneyWeather(hourly, date, startTime, durationHours) {
  const start = Date.parse(`${date}T${startTime}:00Z`);
  const end = start + durationHours * 3600000;
  // Open-Meteo's time strings are Jerusalem wall-clock hours. UTC parsing is
  // used only for ordered calendar arithmetic, never for timezone conversion.
  const indices = hourly.time.flatMap((time, index) => {
    const hour = Date.parse(`${time}:00Z`);
    return hour < end && hour + 3600000 > start ? [index] : [];
  });
  // Open-Meteo precipitation and probability describe the preceding hour.
  const precipitationIndices = hourly.time.flatMap((time, index) => {
    const hourEnd = Date.parse(`${time}:00Z`);
    return hourEnd > start && hourEnd - 3600000 < end ? [index] : [];
  });
  const expectedHours = Math.ceil(end / 3600000) - Math.floor(start / 3600000);
  if (indices.length !== expectedHours || precipitationIndices.length !== expectedHours ||
      indices.some(index => FIELDS.some(field => !Number.isFinite(hourly[field]?.[index]))) ||
      precipitationIndices.some(index => ['precipitation_probability', 'precipitation', 'rain'].some(field => !Number.isFinite(hourly[field]?.[index])))) return null;
  const values = field => indices.map(index => hourly[field][index]);
  const precipitationValues = field => precipitationIndices.map(index => hourly[field][index]);
  const conditions = values('weather_code').map(weatherCondition);
  const severity = { thunderstorm: 8, heavy_rain: 7, snow: 6, rain: 5, drizzle: 4, fog: 3, partly_cloudy: 2, clear: 1, unknown: 0 };
  const dominantCondition = conditions.sort((a, b) => severity[b] - severity[a])[0];
  const weather = {
    minTemperature: round(min(values('temperature_2m'))), maxTemperature: round(max(values('temperature_2m'))),
    minApparentTemperature: round(min(values('apparent_temperature'))), maxApparentTemperature: round(max(values('apparent_temperature'))),
    maxPrecipitationProbability: max(precipitationValues('precipitation_probability')),
    totalPrecipitation: round(precipitationValues('precipitation').reduce((sum, value, index) => {
      const hourEnd = Date.parse(`${hourly.time[precipitationIndices[index]]}:00Z`);
      return sum + value * (Math.min(end, hourEnd) - Math.max(start, hourEnd - 3600000)) / 3600000;
    }, 0)),
    maxWindSpeed: round(max(values('wind_speed_10m'))), maxWindGust: round(max(values('wind_gusts_10m'))), dominantCondition,
  };
  const reasons = [];
  let status = 'good';
  const add = (level, code, value) => {
    reasons.push({ code, value });
    if (level === 'poor' || status === 'good') status = level;
  };
  const r = WEATHER_RULES;
  if (conditions.includes('thunderstorm')) add('poor', 'THUNDERSTORM', null);
  if (conditions.includes('snow')) add('poor', 'SNOW_EXPECTED', null);
  if (conditions.includes('heavy_rain') || weather.totalPrecipitation >= r.precipitationPoorMm) add('poor', 'RAIN_EXPECTED', weather.totalPrecipitation);
  else if (['rain', 'drizzle'].some(condition => conditions.includes(condition)) || weather.totalPrecipitation >= r.precipitationCautionMm) add('caution', 'RAIN_EXPECTED', weather.totalPrecipitation);
  if (weather.maxPrecipitationProbability >= r.rainProbabilityPoor) add('poor', 'HIGH_RAIN_PROBABILITY', weather.maxPrecipitationProbability);
  else if (weather.maxPrecipitationProbability >= r.rainProbabilityCaution) add('caution', 'RAIN_PROBABILITY', weather.maxPrecipitationProbability);
  if (weather.maxApparentTemperature >= r.apparentTempHotPoor) add('poor', 'EXTREME_HEAT', weather.maxApparentTemperature);
  else if (weather.maxApparentTemperature >= r.apparentTempHotCaution) add('caution', 'HEAT', weather.maxApparentTemperature);
  if (weather.minApparentTemperature <= r.apparentTempColdPoor) add('poor', 'EXTREME_COLD', weather.minApparentTemperature);
  else if (weather.minApparentTemperature <= r.apparentTempColdCaution) add('caution', 'COLD', weather.minApparentTemperature);
  if (weather.maxWindGust >= r.windGustPoorKmh) add('poor', 'STRONG_GUSTS', weather.maxWindGust);
  else if (weather.maxWindSpeed >= r.windSpeedCautionKmh) add('caution', 'STRONG_WIND', weather.maxWindSpeed);
  if (conditions.includes('fog')) add('caution', 'FOG', null);
  return { status, weather, reasons };
}

export function suggestBetterTime(hourly, date, startTime, durationHours, selected, earliestLocal = '') {
  if (selected.status !== 'poor') return null;
  const selectedStartMinutes = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3));
  const nextDate = new Date(`${date}T00:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  for (const candidateDate of [date, nextDate.toISOString().slice(0, 10)]) {
    const candidates = [];
    for (let hour = WEATHER_RULES.tourismStartHour; hour + durationHours <= WEATHER_RULES.tourismEndHour; hour++) {
      const time = `${String(hour).padStart(2, '0')}:00`;
      if (candidateDate === date && time === startTime) continue;
      if (`${candidateDate}T${time}` <= earliestLocal) continue;
      const result = evaluateJourneyWeather(hourly, candidateDate, time, durationHours);
      if (result && result.status !== 'poor') candidates.push({ date: candidateDate, startTime: time, endTime: `${String(hour + durationHours).padStart(2, '0')}:00`, ...result, distance: Math.abs(hour * 60 - selectedStartMinutes) });
    }
    candidates.sort((a, b) => (a.status === 'good' ? 0 : 1) - (b.status === 'good' ? 0 : 1) || a.distance - b.distance || a.weather.maxPrecipitationProbability - b.weather.maxPrecipitationProbability);
    if (candidates.length) {
      const { distance, reasons, ...best } = candidates[0];
      return best;
    }
  }
  return null;
}
