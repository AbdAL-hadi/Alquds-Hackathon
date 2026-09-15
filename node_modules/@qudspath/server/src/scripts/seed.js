import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { seedDemoData } from '../services/seedDemoData.js';

const database = createDatabase(readConfig());
try {
  await database.start();
  if (!await database.isReady()) throw new Error('Database is unavailable; demo seed was not applied');
  const result = await seedDemoData(database.models);
  console.info(`Demo seed ${result.datasetVersion} ready: ${JSON.stringify(result.counts)}`);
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
