import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const explore = await readFile(new URL('../src/ExploreScreen.jsx', import.meta.url), 'utf8');
const feed = await readFile(new URL('../src/FeedScreen.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('Explore Add uses the persisted journey flow and exposes all add states', () => {
  assert.match(explore, /onAddPlace/);
  assert.match(explore, /listPlaces/);
  assert.match(explore, /buildExplorePlaces/);
  assert.match(explore, /placeId: String\(place\.id\)/);
  assert.match(explore, /requiresSelection/);
  assert.match(explore, /requiresCreate/);
  assert.match(explore, /Added to your journey/);
  assert.match(explore, /This place is already in your journey/);
  assert.match(explore, /View Journey/);
  assert.match(explore, /feedback\.type === 'error' && <button[^>]+onClick=\{onRetry\}>Retry/);
  assert.match(explore, /feedback\.showJourney && <button[^>]+onClick=\{onViewJourney\}>View Journey/);
  assert.ok(explore.includes('disabled={saving}'));
  assert.ok(explore.includes('onAdd={() => onAdd(place)}'));
});

test('Explore is connected from both Feed and the centered app shell', () => {
  assert.match(feed, /journeySummaries/);
  assert.ok(feed.includes('onAddPlace={onAddPlace}'));
  assert.match(main, /addJourneyStop/);
  assert.ok(main.includes('const journeyCandidates = (summaries = journeySummaries) =>'));
  assert.ok(main.includes('const resolvePlaceId = async place =>'));
  assert.ok(main.includes('await loadJourneySummaries(currentUser, { throwOnError: true })'));
  assert.ok(main.includes('onCreateJourney={() => startBuilder()}'));
  assert.ok(main.includes("onViewJourney={() => setView('journey')}"));
});
