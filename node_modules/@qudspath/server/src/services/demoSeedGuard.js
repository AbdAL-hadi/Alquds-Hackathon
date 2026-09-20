export function assertDemoSeedAllowed(env = process.env) {
  if (String(env.NODE_ENV || '').trim().toLowerCase() === 'production') {
    const error = new Error('Demo seed is disabled when NODE_ENV=production');
    error.code = 'DEMO_SEED_FORBIDDEN';
    throw error;
  }
}
