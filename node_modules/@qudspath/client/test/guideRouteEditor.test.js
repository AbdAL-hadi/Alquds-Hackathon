import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildGuideRoutePayload, hasDuplicateStops, routeFormFromData, validateRouteForm } from '../src/guideRouteEditorLogic.js';

const source = await readFile(new URL('../src/GuideRouteEditor.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

const places = Array.from({ length: 13 }, (_, index) => ({
  id: `0000000000000000000000${String(index + 1).padStart(2, '0')}`,
  slug: `place-${index + 1}`,
  name: { en: `Place ${index + 1}`, ar: `مكان ${index + 1}` },
  description: { en: `Description ${index + 1}`, ar: '' },
  location: { type: 'Point', coordinates: [35.2 + index / 1000, 31.7 + index / 1000] },
  category: 'heritage',
  placeType: 'attraction',
}));

const draftRoute = {
  id: 'route-1',
  title: 'Old City walk',
  description: 'A guide route.',
  languages: ['ar', 'en'],
  visibility: 'private',
  status: 'draft',
  meetingPoint: { type: 'place', placeId: places[0].id },
  stops: [
    { placeId: places[1].id, guideNotes: 'Opening note' },
    { placeId: places[2].id, guideNotes: '' },
  ],
};

test('GuideRouteEditor helpers normalize form data, payloads, duplicates, and publish validation', () => {
  const form = routeFormFromData({
    ...draftRoute,
    meetingPoint: { type: 'custom', name: 'Gate', location: { type: 'Point', coordinates: [35.23, 31.78] } },
  });
  assert.equal(form.meetingPointMode, 'custom');
  assert.equal(form.customMeetingLng, '35.23');
  assert.equal(form.customMeetingLat, '31.78');

  const payload = buildGuideRoutePayload(form);
  assert.deepEqual(payload.meetingPoint.location.coordinates, [35.23, 31.78]);
  assert.equal(payload.stops[0].guideNotes, 'Opening note');

  assert.equal(hasDuplicateStops([{ placeId: 'a' }, { placeId: 'a' }]), true);
  assert.equal(validateRouteForm({ ...form, stops: [{ placeId: places[1].id }] }, 'publish').stops, 'Add at least 2 stops.');
  assert.equal(validateRouteForm({ ...form, stops: places.slice(0, 13).map(place => ({ placeId: place.id, guideNotes: '' })) }, 'publish').stops, 'Routes can include up to 12 stops.');
});

test('GuideRouteEditor source covers Phase 5 editor behavior without blocked features', () => {
  assert.match(source, /Create Route/);
  assert.match(source, /Edit Route/);
  assert.match(source, /Route Details/);
  assert.match(source, /Archived routes are view only/);
  assert.match(source, /Save Draft/);
  assert.match(source, /useRef/);
  assert.match(source, /routeActionRef/);
  assert.match(source, /saveDraft = async \(\{ nested = false \} = \{\}\)/);
  assert.match(source, /saveDraft\(\{ nested: true \}\)/);
  assert.match(source, /Add Place/);
  assert.match(source, /createGuideRoute\(payload\)/);
  assert.match(source, /updateGuideRoute\(routeId, payload\)/);
  assert.match(source, /previewGuideRoute\(saved\.id\)/);
  assert.match(source, /publishGuideRoute\(saved\.id\)/);
  assert.match(source, /Preview needs updating/);
  assert.match(source, /Move stop/);
  assert.match(source, /Already added/);
  assert.match(source, /Publishing is available to verified guides\./);
  assert.match(source, /journey-confirm-dialog/);
  assert.doesNotMatch(source, /window\.confirm|GuideSession|join code|participants|QR|booking|reviews|ratings|passport/);
  assert.match(styles, /\.guide-route-editor/);
  assert.match(styles, /min-height: 48px/);
  assert.match(styles, /overflow-wrap: anywhere/);
});
