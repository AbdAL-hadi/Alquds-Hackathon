import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PENDING_JOIN_CODE_KEY,
  buildGuideSessionJoinUrl,
  clearStoredGuideSessionJoinCode,
  getStoredGuideSessionJoinCode,
  normalizeJoinCode,
  parseGuideSessionJoinIntent,
  storeGuideSessionJoinCode,
} from '../src/guideSessionShareLinks.js';

test('guide session join links normalize and use the current app URL', () => {
  const location = { href: 'https://example.test/app/index.html?lang=en#old' };
  const url = buildGuideSessionJoinUrl(' q7k4m2 ', location);
  assert.equal(url, 'https://example.test/app/index.html?lang=en#join=Q7K4M2');
  assert.equal(normalizeJoinCode(' q7k4m2 '), 'Q7K4M2');
  assert.equal(normalizeJoinCode(''), null);
  assert.equal(normalizeJoinCode('bad'), null);
  assert(!url.includes('localhost'));
  assert(!url.includes('qudspath.example'));
});

test('guide session join intent parser only accepts documented hash format', () => {
  assert.deepEqual(parseGuideSessionJoinIntent({ hash: '#join=Q7K4M2' }), { joinCode: 'Q7K4M2' });
  assert.deepEqual(parseGuideSessionJoinIntent({ hash: '#join=%20q7k4m2%20' }), { joinCode: 'Q7K4M2' });
  assert.equal(parseGuideSessionJoinIntent({ hash: '#profile' }), null);
  assert.equal(parseGuideSessionJoinIntent({ hash: '#join=' }), null);
  assert.equal(parseGuideSessionJoinIntent({ hash: '#join=not-a-code' }), null);
  assert.equal(parseGuideSessionJoinIntent({ hash: '' }), null);
});

test('pending guide session join code uses session storage safely', () => {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };

  assert.equal(storeGuideSessionJoinCode(' q7k4m2 ', storage), 'Q7K4M2');
  assert.equal(values.get(PENDING_JOIN_CODE_KEY), 'Q7K4M2');
  assert.equal(getStoredGuideSessionJoinCode(storage), 'Q7K4M2');

  values.set(PENDING_JOIN_CODE_KEY, 'not-a-code');
  assert.equal(getStoredGuideSessionJoinCode(storage), null);
  assert.equal(storeGuideSessionJoinCode('bad', storage), null);
  assert.equal(values.has(PENDING_JOIN_CODE_KEY), false);

  storeGuideSessionJoinCode('Z9Y8X7', storage);
  clearStoredGuideSessionJoinCode(storage);
  assert.equal(values.has(PENDING_JOIN_CODE_KEY), false);
});

test('pending guide session join storage tolerates unavailable storage', () => {
  const blocked = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
    removeItem: () => { throw new Error('blocked'); },
  };

  assert.equal(getStoredGuideSessionJoinCode(blocked), null);
  assert.equal(storeGuideSessionJoinCode('Q7K4M2', blocked), 'Q7K4M2');
  assert.doesNotThrow(() => clearStoredGuideSessionJoinCode(blocked));
});
