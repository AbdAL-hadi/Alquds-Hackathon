import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/TripPlanner.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Trip Planner pins its footer above bottom navigation and preserves disabled validation', () => {
  assert.match(source, /className="builder-footer trip-planner__footer"/);
  assert.match(source, /disabled=\{!canContinue/);
  assert.match(styles, /\.trip-planner__footer\s*\{[^}]*position: fixed;[^}]*bottom: var\(--bottom-nav-height\);/);
  assert.match(styles, /\.trip-planner__footer\s*\{[^}]*left: 50%;[^}]*width: min\(100%,390px\);/);
  assert.match(styles, /\.trip-planner__content\s*\{[^}]*padding:[^;}]*112px/);
  assert.match(styles, /\.trip-planner__footer \.builder-continue\s*\{[^}]*width: 100%;/);
  assert.match(styles, /env\(safe-area-inset-bottom/);
});

test('Trip cards display persisted day labels and journey titles', () => {
  assert.match(source, /day\.dayLabel/);
  assert.match(source, /day\.journeyTitle/);
  assert.match(source, /day\.journey\?\.journeyTitle/);
});
