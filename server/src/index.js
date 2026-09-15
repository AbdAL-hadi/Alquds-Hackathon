import { readConfig } from './config.js';
import { createDatabase } from './db.js';
import { createApp } from './app.js';
import { createAdminRepository } from './repositories/adminRepository.js';
import { createJourneyRepository } from './repositories/journeyRepository.js';
import { createPassportRepository } from './repositories/passportRepository.js';
import { createPlaceRepository } from './repositories/placeRepository.js';
import { createOrsService } from './services/orsService.js';

let config;
try { config = readConfig(); } catch (error) {
  console.error(error.message);
  process.exit(1);
}
const database = createDatabase(config);
const app = createApp({
  isDatabaseReady: () => database.isReady(),
  placeRepository: createPlaceRepository(database.models),
  journeyRepository: createJourneyRepository(database.models),
  passportRepository: createPassportRepository(database.models),
  adminRepository: createAdminRepository(database.models),
  routeService: createOrsService(config),
  adminApiToken: config.adminApiToken,
});
const server = app.listen(config.port, config.host, () => {
  console.info(`QudsPath API: http://${config.host}:${config.port}`);
});
void database.start();
let closing = false;
function shutdown(exitCode = 0) {
  if (closing) return;
  closing = true;
  const deadline = setTimeout(() => process.exit(1), 5000);
  deadline.unref();
  server.close(async () => {
    try { await database.stop(); } finally { process.exit(exitCode); }
  });
  server.closeIdleConnections();
}
server.on('error', () => {
  console.error('API could not listen. Check HOST and PORT; the port may be in use.');
  shutdown(1);
});
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
