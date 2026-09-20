import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const home = await readFile(new URL('../src/HomeScreen.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const profile = await readFile(new URL('../src/ProfileScreen.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Home exposes guided journey join without changing bottom navigation', () => {
  assert.match(home, /Join a guided journey/);
  assert.match(home, /Guided Journeys/);
  assert.match(home, /onJoinGuideSession/);
  assert.match(home, /onOpenPublicGuidedSessions/);
  assert.match(home, /onOpenPublicGuidedSession/);
  assert.match(home, /My guided journey/);
  assert.match(home, /My Guided Journeys/);
  assert.match(home, /onOpenGuidedSession/);
  assert.match(main, /preferredGuidedSession\(guidedSessions\)/);
  assert.match(main, /homePublicGuidedSessions\(publicGuidedSessions\)/);
  assert.match(main, /view === 'guided-sessions'/);
  assert.match(main, /view === 'public-guided-sessions'/);
  assert.match(main, /view === 'public-guide-session-detail'/);
  assert.match(main, /<BottomNav active=\{navActive\} onChange=\{goTab\} currentUser=\{currentUser\} \/>/);
  assert.match(main, /view === 'guide-session-join'/);
});

test('Guided join is gated through existing Profile login context', () => {
  assert.match(main, /setAuthPrompt\('Sign in to join a guided journey\.'\)/);
  assert.match(main, /setPendingAuthView\('guide-session-join'\)/);
  assert.match(main, /setAuthPrompt\('Sign in to join this guided journey\.'\)/);
  assert.match(main, /setPendingAuthView\('public-guide-session-detail'\)/);
  assert.match(main, /parseGuideSessionJoinIntent\(window\.location\)/);
  assert.match(main, /getStoredGuideSessionJoinCode\(\)/);
  assert.match(main, /storeGuideSessionJoinCode\(joinCode\)/);
  assert.match(main, /clearStoredGuideSessionJoinCode\(\)/);
  assert.match(main, /setPendingJoinCode\(joinCode\)/);
  assert.match(main, /initialJoinCode=\{pendingJoinCode\}/);
  assert.match(main, /onJoinIntentResolved=\{clearPendingJoinIntent\}/);
  assert.match(main, /replaceState\(null, '', `\$\{window\.location\.pathname\}\$\{window\.location\.search\}`\)/);
  assert.match(main, /GuideSessionJoin[\s\S]*onOpenJourney/);
  assert.match(main, /initialAuthMode=\{pendingAuthView \? 'login' : null\}/);
  assert.match(profile, /authPrompt/);
  assert.match(profile, /profile-auth-context/);
});

test('Deep-link join intent survives refresh and is cleared on explicit abandonment', () => {
  assert.match(main, /parseGuideSessionJoinIntent\(window\.location\)\?\.joinCode \|\| getStoredGuideSessionJoinCode\(\)/);
  assert.match(main, /const joinCode = joinIntent\?\.joinCode \|\| getStoredGuideSessionJoinCode\(\) \|\| pendingJoinCode/);
  assert.match(main, /if \(pendingJoinCode && tab !== 'profile'\)/);
  assert.match(main, /setPendingAuthView\(current => current === 'guide-session-join' \? null : current\)/);
  assert.match(main, /const goHome = \(\) => \{[\s\S]*clearPendingJoinIntent\(\)/);
  assert.match(main, /const openGuideSessionJoin = \(\) => \{[\s\S]*clearPendingJoinIntent\(\)/);
  assert.match(main, /onOpenJourney=\{\(session\) => \{[\s\S]*clearPendingJoinIntent\(\)/);
});

test('Guided join CSS stays mobile-first and avoids Phase 9 controls', () => {
  assert.match(styles, /\.guide-session-join-screen\s*\{[\s\S]*padding: 24px 20px/);
  assert.match(styles, /\.home-guided-entry\s*\{[\s\S]*min-height: 68px/);
  assert.match(styles, /\.home-public-guided-row\s*\{[\s\S]*min-height: 82px/);
  assert.match(styles, /\.guide-share-sheet\s*\{[\s\S]*border-radius: 24px 24px 0 0/);
  assert.match(styles, /\.guide-share-qr\s*\{[\s\S]*background: #fff/);
  assert.match(styles, /\.home-guided-active\s*\{[\s\S]*rgba\(184,138,68,\./);
  assert.doesNotMatch(main + home + styles, /Live tracking|WebSocket|participant GPS|join-by-code/);
});
