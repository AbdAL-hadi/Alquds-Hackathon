import { MongoMemoryServer } from 'mongodb-memory-server';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

// This starts a real, disposable mongod; it is not an in-process database mock.
const tempRoot = join(process.cwd(), '.mongo-temp');
await mkdir(tempRoot, { recursive: true });
const dbPath = await mkdtemp(join(tempRoot, 'mongo-mem-'));

const mongo = await MongoMemoryServer.create({
  instance: { port: 27017, portGeneration: false, dbName: 'qudspath', dbPath },
});

console.info(`Temporary MongoDB ready on 127.0.0.1:27017 using ${dbPath}. Data is disposable. Keep this terminal open.`);
async function stop() { await mongo.stop({ doCleanup: true, force: true }); process.exit(0); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
