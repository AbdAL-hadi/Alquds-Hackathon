import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const nav = await readFile(new URL('../src/BottomNav.jsx', import.meta.url), 'utf8');
const dashboardSource = await readFile(new URL('../src/GuideDashboard.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

const routes = [
  { id: 'draft-1', title: 'Draft walk', status: 'draft', visibility: 'private', languages: ['ar', 'en'], stops: [{}, {}], updatedAt: '2026-09-01T00:00:00.000Z' },
  { id: 'published-1', title: 'Published walk', status: 'published', visibility: 'public', languages: ['en'], stops: [{}, {}, {}, {}], geometry: { type: 'LineString', coordinates: [[35.2, 31.7], [35.21, 31.71]] }, distanceMeters: 1800, durationSeconds: 1500, updatedAt: '2026-09-02T00:00:00.000Z' },
  { id: 'archived-1', title: 'Archived walk', status: 'archived', visibility: 'private', languages: ['ar'], stops: [{}, {}], updatedAt: '2026-09-03T00:00:00.000Z' },
];

const sessions = [
  { id: 'scheduled-1', status: 'scheduled', visibility: 'private', scheduledAt: '2026-10-01T09:00:00.000Z', maxParticipants: 20, participantCount: 0, joinCode: 'ABC123', routeSnapshot: { title: 'Scheduled walk', stops: [{}, {}], durationSeconds: 900 } },
  { id: 'live-1', status: 'live', visibility: 'public', scheduledAt: null, maxParticipants: 12, participantCount: 0, joinCode: 'LIVE12', routeSnapshot: { title: 'Live walk', stops: [{}, {}, {}], durationSeconds: 1200 } },
  { id: 'ended-1', status: 'ended', visibility: 'public', scheduledAt: null, maxParticipants: 10, participantCount: 0, joinCode: 'ENDED1', routeSnapshot: { title: 'Ended walk', stops: [{}, {}], durationSeconds: 600 } },
  { id: 'cancelled-1', status: 'cancelled', visibility: 'private', scheduledAt: null, maxParticipants: 8, participantCount: 0, joinCode: 'CANCEL', routeSnapshot: { title: 'Cancelled walk', stops: [{}, {}], durationSeconds: 600 } },
];

async function loadModules() {
  const vite = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), server: { middlewareMode: true }, appType: 'custom' });
  const modules = {
    GuideDashboard: (await vite.ssrLoadModule('/src/GuideDashboard.jsx')).default,
    filterGuideRoutes: (await vite.ssrLoadModule('/src/GuideDashboard.jsx')).filterGuideRoutes,
    filterGuideSessions: (await vite.ssrLoadModule('/src/GuideDashboard.jsx')).filterGuideSessions,
    guideRouteCounts: (await vite.ssrLoadModule('/src/GuideDashboard.jsx')).guideRouteCounts,
    BottomNav: (await vite.ssrLoadModule('/src/BottomNav.jsx')).default,
  };
  return { vite, modules };
}

test('bottom navigation swaps Journey for Guide only for tour guides', async () => {
  const { vite, modules } = await loadModules();
  try {
    const normal = renderToStaticMarkup(createElement(modules.BottomNav, { active: 'journey', currentUser: { role: 'user' } }));
    assert.match(normal, /Journey/);
    assert.doesNotMatch(normal, /Guide/);

    const guide = renderToStaticMarkup(createElement(modules.BottomNav, { active: 'guide', currentUser: { role: 'tour_guide' } }));
    assert.match(guide, /Guide/);
    assert.doesNotMatch(guide, />Journey</);
  } finally {
    await vite.close();
  }
});

test('main wires Guide tab to Guide Dashboard and keeps normal Journey fallback', () => {
  assert.match(main, /import GuideDashboard from '\.\/GuideDashboard\.jsx'/);
  assert.match(main, /import GuideRouteEditor from '\.\/GuideRouteEditor\.jsx'/);
  assert.match(main, /import \{[\s\S]*GuideSessionCreate[\s\S]*GuideSessionDetails[\s\S]*GuideSessionJoin[\s\S]*GuideSessionLive[\s\S]*GuideSessionParticipant[\s\S]*MyGuidedSessions[\s\S]*\} from '\.\/GuideSessionScreen\.jsx'/);
  assert.match(main, /tab === 'guide'[\s\S]*setView\(currentUser\?\.role === 'tour_guide' \? 'guide-dashboard' : 'journey'\)/);
  assert.match(main, /guide-session-create/);
  assert.match(main, /guide-session-live/);
  assert.match(main, /guide-session-details/);
  assert.match(main, /participant-guide-session/);
  assert.match(main, /guided-sessions/);
  assert.match(main, /currentUser\?\.role !== 'tour_guide'/);
  assert.match(main, /<GuideDashboard/);
  assert.match(main, /<GuideRouteEditor/);
  assert.match(main, /<GuideSessionCreate/);
  assert.match(main, /<GuideSessionLive/);
  assert.match(main, /<GuideSessionDetails/);
  assert.match(main, /<GuideSessionParticipant/);
  assert.match(main, /<MyGuidedSessions/);
  assert.match(main, /<JourneyScreen/);
  assert.match(main, /<HomeScreen/);
  assert.match(main, /<ProfileScreen/);
});

test('GuideDashboard counts, filters, empty, error, and verified states render', async () => {
  const { vite, modules } = await loadModules();
  try {
    assert.deepEqual(modules.guideRouteCounts(routes), { draft: 1, published: 1, archived: 1 });
    assert.deepEqual(modules.filterGuideRoutes(routes, 'published').map(route => route.id), ['published-1']);
    assert.deepEqual(modules.filterGuideSessions(sessions, 'upcoming').map(session => session.id), ['scheduled-1']);
    assert.deepEqual(modules.filterGuideSessions(sessions, 'live').map(session => session.id), ['live-1']);
    assert.deepEqual(modules.filterGuideSessions(sessions, 'past').map(session => session.id), ['ended-1', 'cancelled-1']);

    const user = { role: 'tour_guide', displayName: 'Mariam', guideProfile: { publicName: 'Old City Guide', verificationStatus: 'verified' } };
    const html = renderToStaticMarkup(createElement(modules.GuideDashboard, { currentUser: user, initialRoutes: routes, initialSessions: sessions }));
    assert.match(html, /Guide/);
    assert.match(html, /Routes/);
    assert.match(html, /Sessions/);
    assert.match(html, /Old City Guide/);
    assert.match(html, /Verified Guide/);
    assert.match(html, /Draft walk/);
    assert.match(html, /Published walk/);
    assert.match(html, /Archived walk/);
    assert.match(html, /Draft/);
    assert.match(html, /Published/);
    assert.match(html, /Archived/);
    assert.match(html, /Delete/);
    assert.match(html, /Archive/);
    assert.match(html, /Create Session/);
    assert.match(html, />View</);
    assert.doesNotMatch(html, /View \/ Edit/);
    assert.match(html, /1\.8 km/);
    assert.match(html, /25 min/);
    assert.match(html, /Not calculated yet/);
    assert.doesNotMatch(html, /0\.0 km|0 min/);

    const sessionHtml = renderToStaticMarkup(createElement(modules.GuideDashboard, { currentUser: user, initialRoutes: routes, initialSessions: sessions, initialSection: 'sessions' }));
    assert.match(sessionHtml, /Scheduled walk/);
    assert.match(sessionHtml, /Start/);
    assert.match(sessionHtml, /Manage\/View/);
    assert.match(sessionHtml, /Cancel/);
    assert.doesNotMatch(sessionHtml, /Live walk|Ended walk|Cancelled walk/);
    assert.doesNotMatch(sessionHtml, /Next Stop|participant names|QR|earnings|bookings/);

    const empty = renderToStaticMarkup(createElement(modules.GuideDashboard, { currentUser: user, initialRoutes: [], initialSessions: [] }));
    assert.match(empty, /Create your first guided route/);
    assert.match(empty, /Build a route from places in Jerusalem/);

    const error = renderToStaticMarkup(createElement(modules.GuideDashboard, { currentUser: user, initialRoutes: [], initialSessions: [], initialStatus: 'error', initialError: 'Forbidden' }));
    assert.match(error, /Could not load routes/);
    assert.match(error, /Retry/);
  } finally {
    await vite.close();
  }
});

test('GuideDashboard source uses API loading and supported lifecycle actions only', () => {
  assert.match(dashboardSource, /useRef/);
  assert.match(dashboardSource, /routeActionRef/);
  assert.match(dashboardSource, /sessionActionRef/);
  assert.match(dashboardSource, /getGuideRoutes\(\)/);
  assert.match(dashboardSource, /getGuideSessions\(\)/);
  assert.match(dashboardSource, /deleteGuideRoute\(route\.id\)/);
  assert.match(dashboardSource, /archiveGuideRoute\(route\.id\)/);
  assert.match(dashboardSource, /startGuideSession\(session\.id\)/);
  assert.match(dashboardSource, /cancelGuideSession\(session\.id\)/);
  assert.doesNotMatch(dashboardSource, /window\.confirm/);
  assert.doesNotMatch(dashboardSource, /Next Stop|previous stop|join-by-code|earnings|reviews|QR|WebSocket|polling/);
  assert.match(styles, /\.guide-dashboard/);
  assert.match(styles, /\.guide-section-tabs/);
  assert.match(styles, /min-height: 48px/);
});
