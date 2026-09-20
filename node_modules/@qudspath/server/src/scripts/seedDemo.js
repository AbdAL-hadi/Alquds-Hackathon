import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { seedGuideDemoData } from '../services/seedGuideDemoData.js';

const database = createDatabase(readConfig());

try {
  await database.start();
  if (!await database.isReady()) throw new Error('Database is unavailable');
  const demo = await seedGuideDemoData(database.models);
  console.info('QudsPath demo ready');
  console.info('');
  console.info(`Guide: ${demo.guide.email}`);
  console.info(demo.guide.password);
  console.info('');
  console.info(`Traveler: ${demo.traveler.email}`);
  console.info(demo.traveler.password);
  console.info('');
  for (const route of demo.routes) console.info(`${route.visibility === 'public' ? 'Public' : 'Private'} route: ${route.title}`);
  for (const session of demo.sessions) console.info(`${session.visibility === 'public' ? 'Public' : 'Private'} session: ${session.id} code=${session.joinCode}`);
  console.info(`Geometry: ${demo.geometrySource}`);
} catch (error) {
  console.error(error?.message || 'Demo seed failed');
  process.exitCode = 1;
} finally {
  await database.stop();
}
