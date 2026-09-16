import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeLegacyUnicode, localizedValue } from '../src/services/text.js';

test('decodes one legacy Unicode escape sequence into Arabic', () => {
  assert.equal(decodeLegacyUnicode('\\u0627\\u0644\\u0642\\u062f\\u0633'), '\u0627\u0644\u0642\u062f\u0633');
});

test('leaves normal Arabic and English values unchanged', () => {
  assert.equal(decodeLegacyUnicode('\u0627\u0644\u0642\u062f\u0633'), '\u0627\u0644\u0642\u062f\u0633');
  assert.equal(decodeLegacyUnicode('Jerusalem'), 'Jerusalem');
});

test('does not recursively decode a value twice', () => {
  assert.equal(decodeLegacyUnicode('\\u005cu0627'), '\\u0627');
});

test('localizedValue selects a localized field and applies the same safe conversion', () => {
  assert.equal(localizedValue({ ar: '\\u0627\u0644\u0642\u062f\u0633', en: 'Jerusalem' }), '\u0627\u0644\u0642\u062f\u0633');
  assert.equal(localizedValue({ ar: '\u0627\u0644\u0642\u062f\u0633', en: 'Jerusalem' }, 'en'), 'Jerusalem');
});
