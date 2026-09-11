import { MongoMemoryServer } from 'mongodb-memory-server';

// This starts a real, disposable mongod; it is not an in-process database mock.
const mongo = await MongoMemoryServer.create({ instance: { port: 27017, portGeneration: false, dbName: 'qudspath' } });
console.info('Temporary MongoDB ready on 127.0.0.1:27017. Data is disposable. Keep this terminal open.');
async function stop() { await mongo.stop(); process.exit(0); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
