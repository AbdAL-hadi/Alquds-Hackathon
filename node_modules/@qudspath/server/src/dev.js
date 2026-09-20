// The dev command opts into local-only demo features without any .env setting.
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'development';
await import('./index.js');
