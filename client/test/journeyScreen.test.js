import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/JourneyScreen.jsx', import.meta.url), 'utf8');
const overviewSource = await readFile(new URL('../src/JourneyOverview.jsx', import.meta.url), 'utf8');
const mainSource = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const activeJourneySource = await readFile(new URL('../src/ActiveJourney.jsx', import.meta.url), 'utf8');
const stopExperienceSource = await readFile(new URL('../src/StopExperience.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('JourneyScreen uses the reusable Leaflet RouteMap with journey data', () => {
  assert.match(source, /import RouteMap from ['"]\.\/components\/RouteMap\.jsx['"]/);
  assert.match(source, /<RouteMap[\s\S]*geometry=\{journey\?\.geometry\}/);
  assert.match(source, /fallbackGeometry=\{fallbackGeometry\}/);
  assert.match(source, /journey\?\.fallbackGeometry/);
  assert.match(source, /routeSource=\{journey\?\.routeSource\}/);
  assert.match(source, /stops=\{stops\}/);
  assert.match(source, /progress=\{progress\}/);
  assert.match(source, /onExplorePlace=\{setSelectedPlace\}/);
  assert.match(source, /journey\.orderedStops|journey\?\.orderedStops/);
  assert.match(source, /buildFallbackGeometry\(stops\)/);
});

test('JourneyScreen no longer contains the old fake SVG map or hard-coded stop list', () => {
  assert.doesNotMatch(source, /StaticRouteMap|const\s+STOPS\s*=|<polyline|fake streets/);
  assert.doesNotMatch(source, /<svg\s+width=['"]100%['"]\s+height=['"]190/);
  assert.doesNotMatch(source, /Old City Circuit|3\/5/);
});

test('JourneyOverview sends real ordered stops and fallback geometry to Leaflet', () => {
  assert.match(overviewSource, /const stops = Array\.isArray\(journey\?\.orderedStops\) \? journey\.orderedStops : \[\]/);
  assert.match(overviewSource, /fallbackGeometry=\{fallbackGeometry\}/);
  assert.match(overviewSource, /routeSource=\{journey\?\.routeSource\}/);
  assert.match(overviewSource, /stops=\{stops\}/);
  assert.match(overviewSource, /function buildFallbackGeometry\(stops\)/);
  assert.doesNotMatch(overviewSource, /const\s+STOPS\s*=/);
  assert.doesNotMatch(overviewSource, /function JerusalemMap/);
  assert.match(overviewSource, /Personalized by AI/);
  assert.match(overviewSource, /Personalized by planner/);
  assert.match(overviewSource, /AI unavailable - showing a reliable estimated route/);
  assert.match(overviewSource, /onRebuild/);
  assert.match(overviewSource, /handleRebuild/);
  assert.match(overviewSource, /Rebuild route/);
  assert.match(overviewSource, /\{stops\.length \? \(/);
  assert.match(overviewSource, /className="overview-topbar"/);
  assert.match(overviewSource, /onClick=\{handleBack\}/);
  assert.match(overviewSource, /journey\?\.dayLabel/);
  assert.match(overviewSource, /journey\?\.journeyTitle/);
});

test('JourneyScreen renders real journey summaries and blocks archived continuation', () => {
  assert.match(source, /journeys = \[\]/);
  assert.match(source, /visibleJourneys = journeys\.filter\(item => item\.status !== 'archived'\)/);
  assert.match(source, /summary\.completedStopsCount/);
  assert.match(source, /summary\.nextStopName/);
  assert.match(source, /onSelectJourney\?\.?\(item\.id/);
  assert.match(source, /visibleJourneys = journeys\.filter\(item => item\.status !== 'archived'\)/);
  assert.match(source, /CancelJourneyDialog/);
  assert.match(source, /pendingCancelJourney/);
  assert.match(source, /هل أنت متأكد من إلغاء الرحلة؟/);
  assert.doesNotMatch(source, /window\\.confirm/);
});

test('JourneyScreen has separate loading, empty, error, and ready states', () => {
  assert.match(source, /const isLoading = loading/);
  assert.match(source, /const isError = Boolean\(error\)/);
  assert.match(source, /const isEmpty = !isLoading && !isError && !hasJourneys/);
  assert.match(source, /if \(isLoading\)/);
  assert.match(source, /if \(isError\)/);
  assert.match(source, /if \(isEmpty\)/);
});

test('Journey empty state has one builder action and no journey-specific UI', () => {
  assert.match(source, /لا توجد رحلات حالياً/);
  assert.match(source, /No journeys yet/);
  assert.match(source, /خطط رحلتك الأولى واكتشف القدس بطريقتك/);
  assert.match(source, /Plan Your First Journey/);
  assert.match(source, /journey-state-card--empty[\s\S]*onClick=\{onPlanNew\}/);
  assert.match(source, /return \(?\s*<JourneyReadyState/);
  assert.doesNotMatch(source, /0 \/ 0/);
});

test('Journey ready state owns journey progress, route sections, and continue action', () => {
  assert.match(source, /function JourneyReadyState/);
  assert.match(source, /journey-progress-bar/);
  assert.match(source, /journey-route-head/);
  assert.match(source, /journey-timeline/);
  assert.match(source, /canContinue && \(/);
});

test('main keeps journey list state, loads selected details by id, and archives cancelled journeys', () => {
  assert.match(mainSource, /const \[journeySummaries, setJourneySummaries\]/);
  assert.match(mainSource, /await listJourneys\(journeyIdentity\(user\)\)/);
  assert.match(mainSource, /await getJourney\(journeyId, journeyIdentity\(\)\)/);
  assert.match(mainSource, /await startJourney\(journey\.id, journeyIdentity\(\)\)/);
  assert.match(mainSource, /await archiveJourney\(journeyId, journeyIdentity\(\)\)/);
  assert.match(mainSource, /onRetry=\{\(\) => void loadJourneySummaries\(\)\}/);
  assert.match(mainSource, /sessionId: currentUser \? undefined : GUEST_SESSION_ID/);
  assert.doesNotMatch(mainSource, /userId: currentUser\?\.id/);
});

test('BottomNav is shared, fixed, and leaves room for journey content', () => {
  assert.match(mainSource, /const renderShell = \(content\) => \(/);
  assert.match(mainSource, /<BottomNav active=\{navActive\} onChange=\{goTab\} currentUser=\{currentUser\} \/>/);
  assert.match(mainSource, /view\.startsWith\('builder'\)/);
  assert.match(styles, /\.bottom-nav\s*\{[\s\S]*position: absolute;[\s\S]*bottom: 0;/);
  assert.match(styles, /\.screen-scroll\s*\{[\s\S]*padding-bottom: calc\(var\(--bottom-nav-height\)/);
  assert.match(styles, /\.builder-content\s*\{[\s\S]*padding: 32px 20px calc\(178px \+ var\(--bottom-nav-height\)\)/);
  assert.match(styles, /\.builder-footer\s*\{[\s\S]*position: fixed;[\s\S]*bottom: var\(--bottom-nav-height\)/);
  assert.match(styles, /\.journey-tab-actions\s*\{[\s\S]*bottom: var\(--bottom-nav-height\)/);
});

test('ActiveJourney adjust sheet stays inside the mobile app preview', () => {
  assert.match(activeJourneySource, /className="sheet-layer sheet-layer--app"/);
  assert.match(styles, /\.sheet-layer--app\s*\{[\s\S]*width: min\(100%, 390px\);[\s\S]*transform: translateX\(-50%\);/);
  assert.match(styles, /\.sheet-layer--app \.adjust-sheet\s*\{[\s\S]*bottom: var\(--bottom-nav-height\);/);
});

test('ActiveJourney back returns to the main Journey page and keeps selected journey state', () => {
  assert.match(mainSource, /onBack=\{\(\) => setView\('journey'\)\}/);
  assert.doesNotMatch(mainSource, /onBack=\{\(\) => setView\('overview'\)\}/);
});

test('Journey progress actions use backend endpoints and reload saved journey state', () => {
  assert.match(mainSource, /await markStopVisited\(currentJourney\.id, stopId, journeyIdentity\(\)\)/);
  assert.match(mainSource, /await skipStop\(currentJourney\.id, stopId, journeyIdentity\(\)\)/);
  assert.match(mainSource, /const response = await getJourney\(journeyId, journeyIdentity\(\)\)/);
  assert.match(mainSource, /if \(isJourneyProcessed\(updated\)\)[\s\S]*await completeCurrentJourney\(updated\)/);
  assert.match(mainSource, /else[\s\S]*setView\('stop'\)/);
  assert.match(stopExperienceSource, /Continue to next stop/);
  assert.doesNotMatch(stopExperienceSource, /Journey complete/);
});

test('ActiveJourney automatic arrival requires stable accurate GPS and cannot submit a stop twice', () => {
  assert.match(activeJourneySource, /ARRIVAL_MAX_ACCURACY_METERS = 60/);
  assert.match(activeJourneySource, /ARRIVAL_STABLE_READINGS = 2/);
  assert.match(activeJourneySource, /submittedArrivalRef\.current\.has\(stopId\)/);
  assert.match(activeJourneySource, /stableArrivalRef\.current = \{ stopId, count \}/);
  assert.match(activeJourneySource, /void confirmArrival\('auto'\)/);
});

test('ActiveJourney clears stale route data when the destination stop changes', () => {
  assert.match(activeJourneySource, /setNextRoute\(null\)/);
  assert.match(activeJourneySource, /lastRouteRef\.current = \{ position: null, time: 0, stopId: nextStop\?\.placeId \|\| null \}/);
  assert.match(activeJourneySource, /\[journey\?\.id, nextStop\?\.placeId\]/);
});
