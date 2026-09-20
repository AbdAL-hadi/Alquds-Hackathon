import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { hashPassword, normalizeEmail } from '../services/authService.js';

const email = normalizeEmail(process.env.ADMIN_EMAIL);
const password = process.env.ADMIN_PASSWORD;
const displayName = String(process.env.ADMIN_NAME || 'QudsPath Admin').trim();
if (!email || !password || password.length < 8 || !displayName) {
  console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD (8+ characters), and optionally ADMIN_NAME before running admin:create');
  process.exit(1);
}

const database = createDatabase(readConfig());
try {
  await database.start();
  if (!await database.isReady()) throw new Error('Database unavailable; admin account was not changed');
  await database.models.User.findOneAndUpdate(
    { normalizedEmail: email },
    {
      $set: {
        email,
        normalizedEmail: email,
        displayName,
        name: displayName,
        passwordHash: await hashPassword(password),
        preferredLanguage: 'ar',
        role: 'admin',
      },
      $unset: { guideProfile: 1 },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );
  console.info(`Admin account ready: ${email}`);
} catch {
  console.error('Admin account setup failed; verify database availability and credentials');
  process.exitCode = 1;
} finally {
  await database.stop();
}
