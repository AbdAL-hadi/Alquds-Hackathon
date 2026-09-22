import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const feed = await readFile(new URL('../src/FeedScreen.jsx', import.meta.url), 'utf8');
const nav = await readFile(new URL('../src/BottomNav.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('Feed tab is wired inside the centered app shell', () => {
  assert.match(nav, /\['feed', 'Feed', FeedIcon\]/);
  assert.match(main, /<FeedScreen/);
  assert.match(main, /if \(view === 'feed'\) return 'feed'/);
  assert.match(main, /<BottomNav active=\{navActive\} onChange=\{goTab\} currentUser=\{currentUser\} \/>/);
  assert.match(feed, /getFeed\(nextPage, FEED_LIMIT/);
});

test('Feed renders Arabic states, upload preview, errors, and owner deletion', () => {
  assert.match(feed, /const AR_LOADING =/);
  assert.match(feed, /const AR_EMPTY_TITLE =/);
  assert.match(feed, /role="alert"/);
  assert.match(feed, /URL\.createObjectURL/);
  assert.match(feed, /createFeedPost\(formData\)/);
  assert.match(feed, /deleteFeedPost\(postId\)/);
  assert.match(feed, /AR_AUTH_REQUIRED/);
  assert.doesNotMatch(feed, /Ø|Ù|Ã|Â/);
});
