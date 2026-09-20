import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { seedDemoData } from '../services/seedDemoData.js';
import { seedRealData } from '../services/seedRealData.js';
import { seedHomeData } from '../services/seedHomeData.js';
import { seedHospitalityData } from '../services/seedHospitalityData.js';
import { seedEventsData } from '../services/seedEventsData.js';
import { seedCommunityGuidesData } from '../services/seedCommunityGuidesData.js';

function seedChangeSummary(results) {
  return results.reduce((summary, result) => {
    const changes = result.changes?.places || {};
    summary.inserted += changes.inserted || 0;
    summary.updated += changes.updated || 0;
    summary.skipped += changes.skipped || 0;
    summary.duplicatesPrevented += changes.duplicateRecordsPrevented || 0;
    return summary;
  }, { inserted: 0, updated: 0, skipped: 0, duplicatesPrevented: 0 });
}

const database = createDatabase(readConfig());
try {
  await database.start();
  if (!await database.isReady()) throw new Error('Database is unavailable; demo seed was not applied');
  const demo = await seedDemoData(database.models);
  const real = await seedRealData(database.models);
  const home = await seedHomeData(database.models);
  const hospitality = await seedHospitalityData(database.models);
  const communities = await seedCommunityGuidesData(database.models);
  const events = await seedEventsData(database.models);
  console.info(`Demo seed ${demo.datasetVersion} ready: ${JSON.stringify(demo.counts)}`);
  console.info(`Real seed ${real.datasetVersion} ready: ${JSON.stringify(real.counts)} ${JSON.stringify(real.changes?.places || {})} origin=${real.origin || 'unknown'}`);
  console.info(`Home catalog seed ${home.datasetVersion} ready: ${JSON.stringify(home.counts)}`);
  console.info(`Hospitality seed ${hospitality.datasetVersion} ready: ${JSON.stringify(hospitality.counts)} ${JSON.stringify(hospitality.changes?.places || {})}`);
  console.info(`Events seed ready: ${JSON.stringify(events.data)}`);
  console.info(`Community guides seed ready: ${JSON.stringify(communities.data)}`);
  const total = await database.models.Place.countDocuments({});
  const changes = seedChangeSummary([demo, real, home, hospitality]);
  console.info(`Seed summary: inserted=${changes.inserted} updated=${changes.updated} skipped=${changes.skipped} duplicatesPrevented=${changes.duplicatesPrevented} total=${total}`);
  console.info(`Coordinate origin: Overpass=not-used fallback=${real.origin || 'local-curated-fallback'}`);
} catch (error) {
  if (error?.code === 11000) {
    console.error('Demo seed conflict: a stable key is already used by another record');
  } else if (error?.name === 'ValidationError') {
    console.error('Demo seed validation failed');
  } else {
    // Do not print driver/config details here: database errors can contain sensitive connection information.
    console.error('Demo seed failed; verify database availability and credentials');
  }
  process.exitCode = 1;
} finally {
  await database.stop();
}
