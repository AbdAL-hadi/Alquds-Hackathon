import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const home = await readFile(new URL('../src/HomeScreen.jsx', import.meta.url), 'utf8');
const events = await readFile(new URL('../src/EventsScreen.jsx', import.meta.url), 'utf8');
const admin = await readFile(new URL('../src/AdminEventsScreen.jsx', import.meta.url), 'utf8');
const profile = await readFile(new URL('../src/ProfileScreen.jsx', import.meta.url), 'utf8');

test('Events is reachable from Home and uses dedicated public routes without a sixth tab', () => {
  assert.match(main, /import EventsScreen from '\.\/EventsScreen\.jsx'/);
  assert.match(main, /path === '\/events'/);
  assert.match(main, /openEvents/);
  assert.match(main, /<EventsScreen/);
  assert.match(main, /onBack=\{\(\) => selectedEventId \? openEvents\(\) : goHome\(\)\}/);
  assert.match(home, /listEvents/);
  assert.match(home, /فعاليات قريبة منك/);
  assert.match(home, /عرض كل الفعاليات/);
  assert.match(events, /listEvents/);
  assert.match(events, /getEvent/);
  assert.match(events, /attendEvent/);
  assert.match(events, /cancelEventAttendance/);
  assert.match(events, /العودة للرئيسية/);
  assert.match(events, /جارٍ تحميل/);
  assert.match(events, /لا توجد فعاليات/);
  assert.match(events, /role="alert"/);
  assert.doesNotMatch(main, /\['events'/);
});

test('admin Events UI is role-gated and covers CRUD/status actions', () => {
  assert.match(main, /currentUser\?\.role !== 'admin'/);
  assert.match(main, /<AdminEventsScreen/);
  assert.match(profile, /user\.role === 'admin'/);
  assert.match(profile, /onOpenAdminEvents/);
  assert.match(admin, /createAdminEvent/);
  assert.match(admin, /updateAdminEvent/);
  assert.match(admin, /publishAdminEvent/);
  assert.match(admin, /cancelAdminEvent/);
  assert.match(admin, /archiveAdminEvent/);
  assert.match(admin, /deleteAdminEvent/);
  assert.match(admin, /window\.confirm/);
});
