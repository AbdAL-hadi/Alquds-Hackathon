import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { getProfile, updateProfile } from '../src/profileApi.js';

const profile = await readFile(new URL('../src/ProfileScreen.jsx', import.meta.url), 'utf8');
const passport = await readFile(new URL('../src/PassportScreen.jsx', import.meta.url), 'utf8');
const home = await readFile(new URL('../src/HomeScreen.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const nav = await readFile(new URL('../src/BottomNav.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Profile API uses the authenticated cookie endpoint without a userId query', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { user: { id: 'user-1' } } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await getProfile();
  await updateProfile({ displayName: 'Updated' });
  assert.deepEqual(calls.map(call => call.path), ['/api/profile', '/api/profile']);
  assert.equal(calls[0].options.credentials, 'include');
  assert.equal(calls[1].options.method, 'PATCH');
  assert.equal(JSON.parse(calls[1].options.body).displayName, 'Updated');
  assert.equal('userId' in JSON.parse(calls[1].options.body), false);
});

test('Profile navigation and rendering cover guest access, real Passport data, journeys, posts, and states', () => {
  assert.doesNotMatch(nav, /\['profile', 'Profile'/);
  assert.match(home, /className="icon-button icon-button--profile pressable"/);
  assert.match(home, /<ProfileGlyph \/>/);
  assert.match(main, /<ProfileScreen/);
  assert.match(main, /if \(view === 'profile' \|\| view === 'passport'\) return 'profile'/);
  assert.match(main, /<BottomNav active=\{navActive\} onChange=\{goTab\} currentUser=\{currentUser\} \/>/);
  assert.doesNotMatch(main, /passport-tab/);
  assert.match(profile, /AccountAccessScreen/);
  assert.match(profile, /setAuthMode\('login'\)/);
  assert.match(profile, /setAuthMode\('register'\)/);
  assert.doesNotMatch(profile, /<PassportScreen embedded/);
  assert.match(profile, /passport\.localImpact/);
  assert.match(profile, /journeys\.slice\(0, 6\)\.map/);
  assert.match(profile, /feedPosts/);
  assert.match(profile, /deleteFeedPost\(postId\)/);
  assert.match(profile, /role="status"/);
  assert.match(profile, /role="alert"/);
  assert.match(profile, /profile-empty-state/);
  assert.match(passport, /const AR_PASSPORT =/);
  assert.doesNotMatch(profile, />\s*\\u[0-9a-fA-F]{4}/);
  assert.doesNotMatch(passport, />\s*\\u[0-9a-fA-F]{4}/);
});

test('Profile edit sheet stays above the bottom navigation and can scroll', () => {
  assert.match(styles, /\.profile-edit-overlay\s*\{[\s\S]*z-index: 2600;/);
  assert.match(styles, /\.profile-edit-sheet\s*\{[\s\S]*max-height: 85dvh;[\s\S]*overflow-y: auto;[\s\S]*overscroll-behavior: contain;/);
});

test('guide details render only for a tour guide', async () => {
  const vite = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { default: ProfileScreen } = await vite.ssrLoadModule('/src/ProfileScreen.jsx');
    const user = { id: 'user-1', displayName: 'Traveler', email: 'traveler@example.test', role: 'user' };
    const guideProfile = { publicName: 'Old City Guide', languages: ['Arabic', 'English'], bio: 'Local walks', verificationStatus: 'verified' };
    const render = currentUser => renderToStaticMarkup(createElement(ProfileScreen, { currentUser, profile: { user: currentUser } }));

    const regular = render({ ...user, guideProfile });
    assert.doesNotMatch(regular, /profile-guide|Tour Guide|Verified Guide|Old City Guide/);

    const guide = render({ ...user, role: 'tour_guide', guideProfile });
    assert.match(guide, /Tour Guide/);
    assert.match(guide, /Old City Guide/);
    assert.match(guide, /Arabic، English/);
    assert.match(guide, /Local walks/);
    assert.match(guide, /Verified Guide/);

    const pending = render({ ...user, role: 'tour_guide', guideProfile: { ...guideProfile, verificationStatus: 'pending' } });
    assert.doesNotMatch(pending, /Verified Guide/);
  } finally {
    await vite.close();
  }
});
