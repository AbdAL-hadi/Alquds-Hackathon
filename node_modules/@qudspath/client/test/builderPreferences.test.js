import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const step1 = await readFile(new URL('../src/JourneyBuilderStep1.jsx', import.meta.url), 'utf8');
const step2 = await readFile(new URL('../src/JourneyBuilderStep2.jsx', import.meta.url), 'utf8');
const step4 = await readFile(new URL('../src/JourneyBuilderStep4.jsx', import.meta.url), 'utf8');
const step5 = await readFile(new URL('../src/JourneyBuilderStep5.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('Journey Builder Step 2 sends specific route-shaping interests', () => {
  assert.match(step2, /item === 'islamic'[\s\S]*\['islamic', 'spirituality'\]/);
  assert.match(step2, /item === 'christian'[\s\S]*\['christian', 'spirituality', 'history'\]/);
  assert.match(step2, /item === 'markets'[\s\S]*\['markets', 'culture'\]/);
  assert.match(step2, /selectedInterestIds: selected/);
  assert.doesNotMatch(step2, /item === 'islamic' \|\| item === 'christian'/);
  assert.match(main, /initialSelected=\{builderData\.selectedInterestIds\}/);
});


test('Journey Builder skips the removed Step 3 and shows four progress steps', () => {
  assert.doesNotMatch(main, /JourneyBuilderStep3/);
  assert.doesNotMatch(main, /builder-3/);
  assert.match(main, /setView\('builder-4'\)/);
  assert.match(main, /JourneyBuilderStep4 onBack=\{\(\) => setView\('builder-2'\)\}/);
  assert.match(step1, /Step 1 of 4/);
  assert.match(step1, /current=\{1\} total=\{4\}/);
  assert.match(step2, /Step 2 of 4/);
  assert.match(step2, /current=\{2\} total=\{4\}/);
  assert.match(step4, /Step 3 of 4/);
  assert.match(step4, /current=\{3\} total=\{4\}/);
  assert.match(step5, /Step 4 of 4/);
  assert.match(step5, /current=\{4\} total=\{4\}/);
});

test('Journey Builder removes time and trimmed preference options', () => {
  assert.doesNotMatch(step1, /TIME_OPTIONS|How much time|customHours|timeOption/);
  assert.match(step1, /Where would you like/);
  assert.doesNotMatch(step2, /Jewish Heritage|Palestinian Culture|Architecture|Food|Photography|Hidden Gems|Famous Landmarks/);
  assert.doesNotMatch(step2, /toggle\('jewish'\)|toggle\('culture'\)|toggle\('architecture'\)|toggle\('food'\)|toggle\('photography'\)|toggle\('hidden'\)|toggle\('famous'\)/);
  assert.doesNotMatch(step4, /What else would be helpful|PREF_OPTIONS|prefs|togglePref/);
});
test('Journey Builder improves location picking and groups interests', () => {
  assert.match(step1, /journey-location-card--start/);
  assert.match(step1, /journey-location-card--destination/);
  assert.match(step1, /selectedStartLabel/);
  assert.match(step1, /item\.label !== selectedStartLabel/);
  assert.match(step1, /FIXED_START_IDS/);
  assert.match(step2, /Heritage & faith/);
  assert.match(step2, /Markets & crafts/);
  assert.match(step2, /interest-grid--compact/);
});
test('Journey Builder keeps users informed while a recommendation is generated', () => {
  assert.match(step5, /loading = false/);
  assert.match(step5, /disabled=\{loading\}/);
  assert.match(step5, /Generating your journey/);
  assert.match(main, /const \[builderLoading, setBuilderLoading\]/);
  assert.match(main, /setBuilderLoading\(true\)/);
  assert.match(main, /loading=\{builderLoading\}/);
});
