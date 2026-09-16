import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { seedDemoData } from '../services/seedDemoData.js';
import { seedRealData } from '../services/seedRealData.js';

const database = createDatabase(readConfig());
try {
  await database.start();
  if (!await database.isReady()) throw new Error('Database is unavailable; demo seed was not applied');
  const demo = await seedDemoData(database.models);
  const real = await seedRealData(database.models);
  console.info(`Demo seed ${demo.datasetVersion} ready: ${JSON.stringify(demo.counts)}`);
  console.info(`Real seed ${real.datasetVersion} ready: ${JSON.stringify(real.counts)}`);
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
