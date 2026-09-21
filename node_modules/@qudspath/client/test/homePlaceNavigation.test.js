import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const home = await readFile(new URL('../src/HomeScreen.jsx', import.meta.url), 'utf8');
const explore = await readFile(new URL('../src/ExploreScreen.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const detail = await readFile(new URL('../src/PlaceDetail.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Home cards carry stable journey and place identifiers', () => {
  assert.match(home, /slug: 'old-city-circuit'/);
  assert.match(home, /curatedPlaceSlugs: \[/);
  assert.match(home, /souq-al-qattanin-cotton-merchants-market/);
  assert.match(home, /placeId: 'via-dolorosa-jerusalem'/);
  assert.match(home, /placeId: 'mahane-yehuda-market'/);
  assert.match(home, /placeId: 'dome-of-the-rock'/);
  assert.match(home, /onClick=\{\(\) => onClick\?\.\(place\.placeId, place\)\}/);
  assert.doesNotMatch(home, /placeId: ['"]souq-al-qattanin-cotton-merchants-market['"]/);
});

test('curated journeys open the saved journey overview while Build My Journey keeps the builder', () => {
  assert.match(home, /setPendingJourney\(journey\)/);
  assert.match(home, /ConfirmJourneyDialog/);
  assert.match(home, /هل أنت متأكد من تثبيت هذه الرحلة؟/);
  assert.match(home, /onOpenJourneyTemplate\?\.\(selected\)/);
  assert.match(main, /onOpenJourneyTemplate=\{openCuratedJourney\}/);
  assert.match(main, /const openCuratedJourney = async/);
  assert.match(main, /saveJourney\(\{[\s\S]*datasetVersion: 'real-v1'/);
  assert.match(main, /await getJourney\(response\.data\.id, journeyIdentity\(\)\)/);
  assert.match(main, /saved\.data\?\.orderedStops\?\.length/);
  assert.match(main, /setView\('overview'\)/);
  assert.match(main, /onStartBuilder=\{\(\) => startBuilder\(\)\}/);
});

test('Home presents full-stay and single-journey planning as structured option cards', () => {
  assert.match(home, /className="home-plan-actions"/);
  assert.match(home, /home-plan-option--primary/);
  assert.match(home, /home-plan-option--secondary/);
  assert.match(home, /<PlanStayIcon \/>/);
  assert.match(home, /<SingleJourneyIcon \/>/);
  assert.match(home, /Plan my full stay/);
  assert.match(home, /Create a single journey/);
});

test('Explore place actions pass the exact stable place record', () => {
  assert.match(explore, /FEATURED_PLACE_SLUG/);
  assert.match(explore, /listPlaces/);
  assert.match(explore, /placeId: String\(place\.id\)/);
  assert.match(explore, /onViewPlace\?\.\(place\)/);
  assert.match(explore, /type: 'restaurant'/);
  assert.match(explore, /type: 'hotel'/);
  assert.match(explore, /<RouteMap stops=\{mapStops\}/);
  assert.doesNotMatch(explore, /PLACE_PRESENTATIONS|<svg width="100%" height="268"/);
  assert.match(explore, /onClick=\{onViewPlace\}/);
});

test('PlaceDetail fetches and renders only the selected place data', () => {
  assert.match(detail, /loadPlaceDetails\(placeId\)/);
  assert.match(detail, /placeId, initialPlace/);
  assert.match(detail, /place\.imageUrl/);
  assert.match(detail, /sources\.length \? sources\.map/);
  assert.match(detail, /RouteMap stops=\{mapStop\}/);
  assert.match(detail, /showMarkerDetails=\{false\}/);
  assert.match(detail, /Restaurant details/);
  assert.match(detail, /Hotel details/);
  assert.match(detail, /onAddToJourney\?\.\(place\)/);
  assert.match(detail, /status === 'empty'/);
  assert.match(detail, /Details not available yet/);
  assert.match(detail, /status === 'error'/);
  assert.match(detail, /setRetryToken/);
  assert.match(detail, /disposed = true/);
  assert.doesNotMatch(detail, /Souq Al-Qattanin/);
});

test('PlaceDetail keeps the location map sheet inside the mobile app frame', () => {
  assert.match(detail, /className="sheet-layer place-map-overlay"/);
  assert.match(styles, /\.place-map-overlay\s*\{[\s\S]*width: min\(100%, 390px\);[\s\S]*height: 100dvh;[\s\S]*transform: translateX\(-50%\);/);
  assert.match(styles, /\.place-map-sheet\s*\{[\s\S]*max-height: 85dvh;[\s\S]*overflow-y: auto;/);
});
