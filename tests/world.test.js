import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { worlds, anatomy, mindSteps, collective } from '../shared/world.js';
import { areas } from '../shared/model.js';

const bilingual = (value, where) => {
  assert.ok(value && typeof value.he === 'string' && typeof value.en === 'string', where + ' has he and en');
  assert.ok(value.he.trim() && value.en.trim(), where + ' not empty');
};
const image = (src, where) => {
  assert.match(src, /^\.\/assets\/world\/[\w-]+\.jpg$/, where);
  assert.ok(existsSync(src), where + ' file exists: ' + src);
};

test('seven worlds: house, vehicle, aircraft, ship, factory, city, robot', () => {
  assert.deepEqual(worlds.map(w => w.id), ['house', 'vehicle', 'aircraft', 'ship', 'factory', 'city', 'robot']);
});

test('every world is complete in Hebrew and English, with real pictures', () => {
  for (const w of worlds) {
    assert.ok(areas.includes(w.area), w.id + ' area');
    for (const key of ['title', 'tagline', 'today', 'living']) bilingual(w[key], w.id + '.' + key);
    assert.ok(w.organs.length >= 4, w.id + ' organs');
    for (const o of w.organs) { bilingual(o.name, w.id + ' organ'); bilingual(o.text, w.id + ' organ text'); bilingual(o.nature, w.id + ' organ nature'); assert.ok(o.icon); }
    assert.equal(w.challenges.length, 3, w.id + ' challenges');
    w.challenges.forEach((c, i) => bilingual(c, w.id + ' challenge ' + i));
    assert.ok(w.images.length >= 1, w.id + ' images');
    w.images.forEach((img, i) => { image(img.src, w.id + ' image ' + i); bilingual(img.caption, w.id + ' caption ' + i); });
    assert.match(w.guide, /^\.\/assets\/world\/guide-[1-4]\.jpg$/);
  }
});

test('anatomy of a living thing: eight organs with nature examples', () => {
  assert.equal(anatomy.length, 8);
  for (const o of anatomy) { bilingual(o.name, 'anatomy'); bilingual(o.text, 'anatomy text'); bilingual(o.nature, 'anatomy nature'); assert.ok(o.icon); }
});

test('five steps of mind and the shared memory story', () => {
  assert.equal(mindSteps.length, 5);
  for (const s of mindSteps) { bilingual(s.name, 'step'); bilingual(s.text, 'step text'); }
  assert.ok(collective.length >= 3);
  collective.forEach(p => bilingual(p, 'collective'));
});
