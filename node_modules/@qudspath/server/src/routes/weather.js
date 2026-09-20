import express from 'express';
import { getDemoJourneyWeather } from '../services/weatherDemoService.js';

export function createWeatherRouter({ weatherService }) {
  const router = express.Router();
  const demoEnvironment = ['development', 'test'].includes(process.env.NODE_ENV);
  router.post('/journey', async (req, res) => {
    const { date, startTime, durationHours } = req.body || {};
    const testWeather = req.body?.testWeather;
    const validDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
    const validTime = typeof startTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime);
    const validDuration = typeof durationHours === 'number' && Number.isInteger(durationHours) && durationHours >= 1 && durationHours <= 12;
    if (!validDate || !validTime || !validDuration) return res.status(400).json({ error: { code: 'INVALID_WEATHER_REQUEST', message: 'Provide a valid date, start time, and duration of 1 to 12 hours' } });
    if (testWeather !== undefined) {
      if (!['good', 'caution', 'poor'].includes(testWeather)) return res.status(400).json({ error: { code: 'INVALID_TEST_WEATHER', message: 'testWeather must be good, caution, or poor' } });
      const localRequest = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
      if (!demoEnvironment || !localRequest) return res.status(403).json({ error: { code: 'WEATHER_DEMO_DISABLED', message: 'Weather demo mode is unavailable' } });
      return res.set('Cache-Control', 'no-store').json(getDemoJourneyWeather({ date, startTime, durationHours, testWeather }));
    }
    res.set('Cache-Control', 'no-store').json(await weatherService.getJourneyWeather({ date, startTime, durationHours }));
  });
  return router;
}
