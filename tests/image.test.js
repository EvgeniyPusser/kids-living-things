import test from 'node:test';
import assert from 'node:assert/strict';
import { fitSize, pictureLimit } from '../web/image.js';

test('fitSize keeps proportions within 1280', () => {
  assert.deepEqual(fitSize(4000, 3000), { w: 1280, h: 960 });
  assert.deepEqual(fitSize(800, 600), { w: 800, h: 600 });
  assert.deepEqual(fitSize(1000, 3000), { w: 427, h: 1280 });
  assert.deepEqual(fitSize(2000, 2000, 500), { w: 500, h: 500 });
});

test('picture limit matches the server', async () => {
  const { pictureLimit: server } = await import('../server/works.mjs');
  assert.equal(pictureLimit, server);
});
