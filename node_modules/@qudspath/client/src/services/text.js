const LEGACY_UNICODE_ESCAPE = /\\u([0-9a-fA-F]{4})/g;

// Legacy API records may contain one literal Unicode escape. Decode only that
// known representation, and do one replacement pass so values are not decoded twice.
export function decodeLegacyUnicode(value) {
  if (typeof value !== 'string' || !value.includes('\\u')) return value;
  return value.replace(LEGACY_UNICODE_ESCAPE, (_match, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

export function localizedValue(value, language = 'ar') {
  if (typeof value === 'string') return decodeLegacyUnicode(value);
  if (!value || typeof value !== 'object') return '';
  return decodeLegacyUnicode(value[language] || value.ar || value.en || '');
}
