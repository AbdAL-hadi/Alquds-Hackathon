import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyzeHeritageImage, validateDiscoveryImage } from '../src/discoveryApi.js';

const activeSource = await readFile(new URL('../src/ActiveJourney.jsx', import.meta.url), 'utf8');
const scannerSource = await readFile(new URL('../src/LandmarkScanner.jsx', import.meta.url), 'utf8');
const apiSource = await readFile(new URL('../src/discoveryApi.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('ActiveJourney exposes a Discover Jerusalem action without changing progress endpoints', () => {
  assert.match(activeSource, /import LandmarkScanner from ['"]\.\/LandmarkScanner\.jsx['"]/);
  assert.match(activeSource, /const \[scannerOpen, setScannerOpen\] = useState\(false\)/);
  assert.match(activeSource, /Discover Jerusalem/);
  assert.match(activeSource, /اكتشف ما حولك/);
  assert.match(activeSource, /<LandmarkScanner[\s\S]*journey=\{journey\}[\s\S]*currentStop=\{nextStop\}/);
  assert.doesNotMatch(activeSource, /setScannerOpen\(true\)[\s\S]{0,120}onArrive/);
});

test('LandmarkScanner implements capture, preview, analyzing, result, and error states inside the app', () => {
  assert.match(scannerSource, /CAPTURE: 'capture'/);
  assert.match(scannerSource, /PREVIEW: 'preview'/);
  assert.match(scannerSource, /ANALYZING: 'analyzing'/);
  assert.match(scannerSource, /RESULT: 'result'/);
  assert.match(scannerSource, /ERROR: 'error'/);
  assert.match(scannerSource, /role="dialog"/);
  assert.match(scannerSource, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(scannerSource, /capture="environment"/);
  assert.match(scannerSource, /URL\.revokeObjectURL/);
  assert.doesNotMatch(scannerSource, /localStorage|sessionStorage/);
});

test('discovery API posts multipart FormData without manual Content-Type and keeps guest identity', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { status: 'uncertain' } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const file = new File([new Uint8Array([1, 2, 3])], 'scene.png', { type: 'image/png' });
  await analyzeHeritageImage({ image: file, latitude: 31.7, longitude: 35.2, journeyId: 'j1', currentStopId: 's1', preferredLanguage: 'ar', sessionId: 'guest-1' });

  assert.equal(calls[0].path, '/api/discovery/analyze');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers?.['Content-Type'], undefined);
  assert.equal(calls[0].options.body instanceof FormData, true);
  assert.equal(calls[0].options.body.get('sessionId'), 'guest-1');
});

test('discovery client validates only supported images up to 5 MB', () => {
  assert.equal(validateDiscoveryImage(new File([new Uint8Array(10)], 'scene.png', { type: 'image/png' })), '');
  assert.match(validateDiscoveryImage(null), /Choose/);
  assert.match(validateDiscoveryImage(new File([new Uint8Array(10)], 'scene.gif', { type: 'image/gif' })), /JPEG/);
  assert.match(validateDiscoveryImage(new File([new Uint8Array((5 * 1024 * 1024) + 1)], 'scene.png', { type: 'image/png' })), /5 MB/);
});

test('scanner styling is mobile modal UI and does not depend on browser confirm', () => {
  assert.match(styles, /\.scanner-layer\s*\{[\s\S]*position: fixed/);
  assert.match(styles, /\.scanner-sheet\s*\{[\s\S]*width: min\(100%, 430px\)/);
  assert.match(styles, /\.discovery-button\s*\{/);
  assert.doesNotMatch(scannerSource, /window\.confirm|alert\(/);
  assert.match(apiSource, /timeoutMs: 45000/);
});
