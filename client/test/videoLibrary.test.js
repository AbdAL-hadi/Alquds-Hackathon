import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { videoLibrary } from '../src/data/videoLibrary.js';

test('video library points at supplied static videos without invented place mappings', async () => {
  assert.equal(videoLibrary.length, 5);
  assert.deepEqual(videoLibrary.map(video => video.title), ['القدس قديماً', 'سوق القطانين', 'محطة القطار العثمانية', 'حارة المغاربة', 'سوق اللحامين']);
  for (const video of videoLibrary) {
    assert.match(video.videoUrl, /^\/videos\/.+\.mov$/);
    assert.match(video.posterUrl, /^https:\/\/.+/);
    assert.deepEqual(video.relatedPlaceSlugs, []);
    assert.equal(video.language, undefined);
    assert.equal(video.durationSeconds, undefined);
    const file = new URL(`../public${video.videoUrl}`, import.meta.url);
    const info = await stat(file);
    assert(info.size > 0);
    assert(info.size < 100 * 1024 * 1024);
  }
});
