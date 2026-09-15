import express from 'express';
import { createAdminRouter } from './routes/admin.js';
import { createJourneysRouter } from './routes/journeys.js';
import { createPassportRouter } from './routes/passport.js';
import { createPlacesRouter } from './routes/places.js';
import { createRoutesRouter } from './routes/routes.js';

export function createApp({ isDatabaseReady, placeRepository = {}, journeyRepository = {}, passportRepository = {}, adminRepository = {}, routeService = {}, adminApiToken = '' }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', async (_req, res) => {
    let ready = false;
    try { ready = await isDatabaseReady(); } catch { /* readiness failure is 503 */ }
    res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'unavailable',
      server: 'up',
      database: ready ? 'up' : 'down',
    });
  });
  app.use('/api/places', createPlacesRouter({ isDatabaseReady, placeRepository }));
  app.use('/api/routes', createRoutesRouter({ routeService }));
  app.use('/api/journeys', createJourneysRouter({ isDatabaseReady, journeyRepository, routeService }));
  app.use('/api/passport', createPassportRouter({ isDatabaseReady, passportRepository }));
  app.use('/api/admin', createAdminRouter({ isDatabaseReady, adminRepository, adminApiToken }));

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });
  app.use((error, _req, res, _next) => {
    if (error?.code === 11000) {
      return res.status(409).json({ error: { code: 'DUPLICATE_RESOURCE', message: 'Resource already exists' } });
    }
    const badJson = error.type === 'entity.parse.failed';
    const tooLarge = error.type === 'entity.too.large';
    return res.status(badJson ? 400 : tooLarge ? 413 : 500).json({
      error: {
        code: badJson ? 'INVALID_JSON' : tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INTERNAL_ERROR',
        message: badJson ? 'Invalid JSON body' : tooLarge ? 'Request body too large' : 'Unexpected server error',
      },
    });
  });
  return app;
}
