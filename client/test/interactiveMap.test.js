import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/components/InteractiveMap.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('InteractiveMap shows an approximate Jerusalem boundary guide', () => {
  assert.match(source, /Polygon/);
  assert.match(source, /JERUSALEM_BOUNDARY_GUIDE/);
  assert.match(source, /color: '#b7463a'/);
  assert.match(source, /Approx\. Jerusalem boundary/);
  assert.match(styles, /\.map-boundary-label/);
});
