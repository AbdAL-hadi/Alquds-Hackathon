import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const home = await readFile(new URL('../src/HomeScreen.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const profile = await readFile(new URL('../src/ProfileScreen.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Home exposes guided journey join without changing bottom navigation', () => {
  assert.match(home, /Join a guided journey/);
  assert.match(home, /onJoinGuideSession/);
  assert.match(home, /My guided journey/);
  assert.match(home, /My Guided Journeys/);
  assert.match(home, /onOpenGuidedSession/);
  assert.match(main, /preferredGuidedSession\(guidedSessions\)/);
  assert.match(main, /view === 'guided-sessions'/);
  assert.match(main, /<BottomNav active=\{navActive\} onChange=\{goTab\} currentUser=\{currentUser\} \/>/);
  assert.match(main, /view === 'guide-session-join'/);
});

test('Guided join is gated through existing Profile login context', () => {
  assert.match(main, /setAuthPrompt\('Sign in to join a guided journey\.'\)/);
  assert.match(main, /setPendingAuthView\('guide-session-join'\)/);
  assert.match(main, /initialAuthMode=\{pendingAuthView \? 'login' : null\}/);
  assert.match(profile, /authPrompt/);
  assert.match(profile, /profile-auth-context/);
});

test('Guided join CSS stays mobile-first and avoids Phase 9 controls', () => {
  assert.match(styles, /\.guide-session-join-screen\s*\{[\s\S]*padding: 24px 20px/);
  assert.match(styles, /\.home-guided-entry\s*\{[\s\S]*min-height: 68px/);
  assert.match(styles, /\.home-guided-active\s*\{[\s\S]*rgba\(184,138,68,\./);
  assert.doesNotMatch(main + home + styles, /Next Stop|Live tracking|WebSocket|participant GPS|QRCode|join-by-code/);
});
