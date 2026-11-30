import test from 'node:test';
import assert from 'node:assert/strict';
import { strings, t, dir, languages } from '../shared/i18n.js';

test('every string has non-empty he and en', () => {
  for (const [key, value] of Object.entries(strings)) {
    assert.equal(value.length, 2, key);
    assert.ok(value[0].trim() && value[1].trim(), key);
  }
});

test('t returns the language variant', () => {
  assert.equal(t('siteName', 'he'), strings.siteName[0]);
  assert.equal(t('siteName', 'en'), strings.siteName[1]);
});

test('t throws on unknown key', () => {
  assert.throws(() => t('nope', 'he'));
});

test('dir', () => {
  assert.equal(dir('he'), 'rtl');
  assert.equal(dir('en'), 'ltr');
  assert.deepEqual(languages, ['he', 'en']);
});

import { analogues, steps, samples } from '../shared/help.js';
import { properties, areas, validateWork } from '../shared/model.js';

test('help content complete', () => {
  for (const prop of properties) {
    assert.ok(analogues[prop]?.length >= 3, prop);
    for (const a of analogues[prop]) assert.ok(a.he.trim() && a.en.trim(), prop);
    assert.ok(strings['prop_' + prop] && strings['propHint_' + prop], prop);
  }
  for (const area of areas) assert.ok(strings['area_' + area], area);
  assert.deepEqual(steps, ['what', 'property', 'nature', 'how', 'draw']);
  for (const step of steps) assert.ok(strings['step_' + step + '_title'] && strings['step_' + step + '_hint'], step);
  assert.equal(samples.length, 2);
  for (const sample of samples) {
    assert.equal(sample.sample, true);
    for (const lang of ['he', 'en']) {
      const work = sample[lang];
      assert.deepEqual(validateWork({ ...work, picture: null }, { publish: true }), ['pictureRequired'], lang);
      assert.match(sample.image, /^\.\/assets\/samples\/[\w-]+\.svg$/);
    }
  }
});

import { readdirSync, readFileSync } from 'node:fs';

test('every t(key) used by the screens exists in both languages', () => {
  const files = ['web/app.js', 'web/cards.js', ...readdirSync('web/screens').map(f => 'web/screens/' + f)];
  const missing = new Set();
  for (const file of files) {
    for (const [, key] of readFileSync(file, 'utf8').matchAll(/\bt\('([A-Za-z_]+)'\)/g)) if (!strings[key]) missing.add(file + ': ' + key);
  }
  assert.deepEqual([...missing], []);
});

test('no string key is written twice (the second would silently replace the first)', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../shared/i18n.js', import.meta.url), 'utf8');
  const keys = [...source.matchAll(/^\s{2}(\w+): \[/gm)].map(m => m[1]);
  const twice = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert.deepEqual(twice, []);
});
