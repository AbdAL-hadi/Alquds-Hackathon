import { createHash, randomBytes, scrypt, timingSafeEqual as cryptoTimingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const PASSWORD_SCHEME = 'scrypt';
const PASSWORD_KEY_LENGTH = 64;
const PASSWORD_COST = 16384;
const PASSWORD_BLOCK_SIZE = 8;
const PASSWORD_PARALLELIZATION = 1;

export const AUTH_COOKIE_NAME = 'qudspath_session';
export const AUTH_SESSION_DAYS = 30;

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function sessionExpiry(now = new Date()) {
  return new Date(now.getTime() + AUTH_SESSION_DAYS * 24 * 60 * 60 * 1000);
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scryptAsync(password, salt, PASSWORD_KEY_LENGTH, {
    N: PASSWORD_COST,
    r: PASSWORD_BLOCK_SIZE,
    p: PASSWORD_PARALLELIZATION,
    maxmem: 64 * 1024 * 1024,
  });
  return [
    PASSWORD_SCHEME,
    PASSWORD_COST,
    PASSWORD_BLOCK_SIZE,
    PASSWORD_PARALLELIZATION,
    salt.toString('base64url'),
    Buffer.from(derivedKey).toString('base64url'),
  ].join('$');
}

export async function verifyPassword(password, encodedHash) {
  try {
    const [scheme, cost, blockSize, parallelization, encodedSalt, encodedKey] = String(encodedHash || '').split('$');
    if (scheme !== PASSWORD_SCHEME || !encodedSalt || !encodedKey) return false;
    const salt = Buffer.from(encodedSalt, 'base64url');
    const expectedKey = Buffer.from(encodedKey, 'base64url');
    const derivedKey = await scryptAsync(password, salt, expectedKey.length, {
      N: Number(cost),
      r: Number(blockSize),
      p: Number(parallelization),
      maxmem: 64 * 1024 * 1024,
    });
    return cryptoTimingSafeEqual(Buffer.from(derivedKey), expectedKey);
  } catch {
    return false;
  }
}

export function serializeAuthCookie(token, { secure = false } = {}) {
  const attributes = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${AUTH_SESSION_DAYS * 24 * 60 * 60}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) attributes.push('Secure');
  return attributes.join('; ');
}

export function clearAuthCookie({ secure = false } = {}) {
  const attributes = [`${AUTH_COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly', 'SameSite=Lax'];
  if (secure) attributes.push('Secure');
  return attributes.join('; ');
}

export function readAuthCookie(header = '') {
  const pair = String(header).split(';').map(item => item.trim()).find(item => item.startsWith(`${AUTH_COOKIE_NAME}=`));
  if (!pair) return '';
  try { return decodeURIComponent(pair.slice(AUTH_COOKIE_NAME.length + 1)); } catch { return ''; }
}
