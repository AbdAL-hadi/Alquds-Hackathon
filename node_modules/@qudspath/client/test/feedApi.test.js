import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedPost, deleteFeedPost, getFeed, getFeedPost } from '../src/feedApi.js';

test('feed API helpers use pagination, cookie credentials, and FormData without a manual boundary', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'post-1' }, meta: { hasMore: false } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await getFeed(2, 10);
  await getFeedPost('post-1');
  const formData = new FormData();
  formData.append('caption', 'A Jerusalem moment');
  await createFeedPost(formData);
  await deleteFeedPost('post-1');

  assert.deepEqual(calls.map(call => call.path), [
    '/api/feed?page=2&limit=10',
    '/api/feed/posts/post-1',
    '/api/feed/posts',
    '/api/feed/posts/post-1',
  ]);
  assert.equal(calls[2].options.method, 'POST');
  assert.equal(calls[2].options.credentials, 'include');
  assert.equal(calls[2].options.body instanceof FormData, true);
  assert.equal('Content-Type' in calls[2].options.headers, false);
});
