import mongoose from 'mongoose';
import { createModels } from './models/index.js';

export function createDatabase(config) {
  const connection = mongoose.createConnection();
  const models = createModels(connection);
  let retryTimer;
  let stopped = false;
  // The driver reconnects after an established connection drops. Initial failures
  // need an explicit retry. Never log driver errors: they can contain credentials.
  connection.on('error', () => {});
  async function connect() {
    try {
      await connection.openUri(config.mongoUri, {
        serverSelectionTimeoutMS: config.mongoTimeoutMs,
        connectTimeoutMS: config.mongoTimeoutMs,
        socketTimeoutMS: config.mongoTimeoutMs,
        heartbeatFrequencyMS: 1000,
        bufferCommands: false,
      });
      console.info('MongoDB connected');
    } catch {
      if (!stopped) {
        console.warn('MongoDB unavailable; retrying');
        retryTimer = setTimeout(connect, config.mongoRetryMs);
      }
    }
  }

  return {
    connection,
    models,
    start() { return connect(); },
    async isReady() {
      if (connection.readyState !== 1 || !connection.db) return false;
      try {
        // A live, bounded ping checks current availability, not a cached startup flag.
        await connection.db.admin().command({ ping: 1 }, { timeoutMS: config.mongoTimeoutMs });
        return true;
      } catch {
        return false;
      }
    },
    async stop() {
      stopped = true;
      clearTimeout(retryTimer);
      await connection.close();
    },
  };
}
