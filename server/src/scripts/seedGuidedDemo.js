import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { seedRealData } from '../services/seedRealData.js';
import { seedHomeData } from '../services/seedHomeData.js';
import { seedHospitalityData } from '../services/seedHospitalityData.js';
import { seedEventsData } from '../services/seedEventsData.js';
import { seedCommunityGuidesData } from '../services/seedCommunityGuidesData.js';
import { seedGuideDemoData } from '../services/seedGuideDemoData.js';
import { assertDemoSeedAllowed } from '../services/demoSeedGuard.js';

assertDemoSeedAllowed();
const database = createDatabase(readConfig());
try {
  await database.start();
  if (!await database.isReady()) throw new Error('Database is unavailable; guided demo seed was not applied');
  await seedRealData(database.models);
  await seedHomeData(database.models);
  await seedHospitalityData(database.models);
  await seedEventsData(database.models);
  await seedCommunityGuidesData(database.models);
  const result = await seedGuideDemoData(database.models);
  console.info('QudsPath guided demo ready');
  console.info(`Guide: ${result.credentials.guide.email} / ${result.credentials.guide.password}`);
  console.info(`Traveler: ${result.credentials.traveler.email} / ${result.credentials.traveler.password}`);
  for (const route of result.routes) console.info(`Route: ${route.title} (${route.visibility}, ${route.stops} stops, ${route.routeSource})`);
  for (const session of result.sessions) console.info(`Session: ${session.joinCode} (${session.visibility}, ${session.status})`);
} catch (error) {
  if (error?.code === 'DEMO_PLACES_MISSING') console.error(error.message);
  else if (error?.code === 'DEMO_SEED_FORBIDDEN') console.error(error.message);
  else console.error('Guided demo seed failed; verify database availability and run the standard seed first');
  process.exitCode = 1;
} finally {
  await database.stop();
}
