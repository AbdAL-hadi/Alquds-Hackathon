import { evaluateJourneyWeather, suggestBetterTime, WEATHER_FIELDS } from './weatherSuitabilityService.js';

export const JERUSALEM_WEATHER = Object.freeze({ latitude: 31.7683, longitude: 35.2137, timezone: 'Asia/Jerusalem' });
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_MS = 10 * 60 * 1000;

export function createWeatherService({ fetchImpl = fetch, now = () => Date.now() } = {}) {
  let cached = null;
  let expires = 0;
  let pending = null;

  async function getJerusalemForecast() {
    if (cached && now() < expires) return cached;
    if (pending) return pending;
    pending = (async () => {
      const url = new URL(FORECAST_URL);
      const params = {
        ...JERUSALEM_WEATHER, hourly: WEATHER_FIELDS.join(','), forecast_days: '16',
        temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm',
      };
      Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error('Weather provider error');
      const data = await response.json();
      const hourly = data?.hourly;
      if (!Array.isArray(hourly?.time) || !hourly.time.length ||
          WEATHER_FIELDS.some(field => !Array.isArray(hourly[field]) || hourly[field].length !== hourly.time.length)) {
        throw new Error('Malformed weather forecast');
      }
      cached = hourly;
      expires = now() + CACHE_MS;
      return hourly;
    })();
    try { return await pending; } finally { pending = null; }
  }

  async function getJourneyWeather({ date, startTime, durationHours }) {
    const localToday = new Intl.DateTimeFormat('en-CA', { timeZone: JERUSALEM_WEATHER.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now()));
    const lastDate = new Date(`${localToday}T00:00:00Z`);
    lastDate.setUTCDate(lastDate.getUTCDate() + 15);
    if (date < localToday || date > lastDate.toISOString().slice(0, 10)) return { success: true, available: false, reason: 'FORECAST_NOT_AVAILABLE' };
    try {
      const hourly = await getJerusalemForecast();
      const requestedStart = Date.parse(`${date}T${startTime}:00Z`);
      const requestedEnd = requestedStart + durationHours * 3600000;
      const firstForecastHour = Date.parse(`${hourly.time[0]}:00Z`);
      const lastForecastHour = Date.parse(`${hourly.time.at(-1)}:00Z`);
      if (requestedStart < firstForecastHour || requestedEnd > lastForecastHour) return { success: true, available: false, reason: 'FORECAST_NOT_AVAILABLE' };
      const result = evaluateJourneyWeather(hourly, date, startTime, durationHours);
      if (!result) return { success: true, available: false, reason: hourly.time.some(time => time.startsWith(`${date}T`)) ? 'WEATHER_SERVICE_UNAVAILABLE' : 'FORECAST_NOT_AVAILABLE' };
      const end = new Date(requestedEnd);
      const endDate = end.toISOString().slice(0, 10);
      const period = { date, startTime, endTime: end.toISOString().slice(11, 16), durationHours, ...(endDate !== date ? { endDate } : {}) };
      const localNow = new Intl.DateTimeFormat('sv-SE', { timeZone: JERUSALEM_WEATHER.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(now())).replace(' ', 'T');
      const suggested = suggestBetterTime(hourly, date, startTime, durationHours, result, localNow);
      const suggestion = suggested && {
        date: suggested.date, startTime: suggested.startTime, endTime: suggested.endTime,
        status: suggested.status, weather: suggested.weather,
      };
      return { success: true, available: true, status: result.status, period, weather: result.weather, reasons: result.reasons, suggestion };
    } catch {
      return { success: true, available: false, reason: 'WEATHER_SERVICE_UNAVAILABLE' };
    }
  }
  return { getJerusalemForecast, getJourneyWeather };
}
