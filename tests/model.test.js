import test from 'node:test';
import assert from 'node:assert/strict';
import { areas, properties, portalProperty, emptyWork, validateWork, openPart } from '../shared/model.js';

const titled = () => ({ ...emptyWork(), title: 'Ship' });

test('save needs only a title', () => {
  assert.deepEqual(validateWork(titled(), { publish: false }), []);
  assert.ok(validateWork(emptyWork(), { publish: false }).includes('titleRequired'));
});

test('publish needs idea, area, property, picture', () => {
  const errors = validateWork(titled(), { publish: true });
  for (const key of ['ideaRequired', 'areaRequired', 'propertyRequired', 'pictureRequired']) assert.ok(errors.includes(key), key);
  const full = { ...titled(), idea: 'Heals its hull', area: 'ship', properties: ['heals'], picture: 'sha' };
  assert.deepEqual(validateWork(full, { publish: true }), []);
});

test('unknown property refused', () => {
  assert.ok(validateWork({ ...titled(), properties: ['flies'] }, { publish: false }).includes('invalid'));
  assert.ok(validateWork({ ...titled(), properties: ['heals', 'heals'] }, { publish: false }).includes('invalid'));
});

test('limits: title 120, idea 300, details 20000, how 2000, parents 5', () => {
  assert.ok(validateWork({ ...titled(), title: 'x'.repeat(121) }, {}).includes('tooLong'));
  assert.ok(validateWork({ ...titled(), idea: 'x'.repeat(301) }, {}).includes('tooLong'));
  assert.ok(validateWork({ ...titled(), closed: { how: {}, details: 'x'.repeat(20001) } }, {}).includes('tooLong'));
  assert.ok(validateWork({ ...titled(), closed: { how: { heals: { senses: 'x'.repeat(2001), does: '', result: '' } }, details: '' } }, {}).includes('tooLong'));
  assert.ok(validateWork({ ...titled(), parents: ['a', 'b', 'c', 'd', 'e', 'f'] }, {}).includes('tooManyParents'));
});

test('openPart has no closed key', () => {
  const work = { ...titled(), closed: { how: { heals: { senses: 'secret', does: '', result: '' } }, details: 'secret' } };
  const open = openPart(work);
  assert.equal('closed' in open, false);
  assert.equal(JSON.stringify(open).includes('secret'), false);
  assert.deepEqual(Object.keys(open).sort(), ['area', 'idea', 'parents', 'picture', 'properties', 'title']);
});

test('areas, properties and portal mapping', () => {
  assert.deepEqual(areas, ['house', 'vehicle', 'aircraft', 'ship', 'factory', 'city', 'robot', 'other']);
  assert.deepEqual(properties, ['keeps', 'heals', 'senses', 'adapts', 'learns', 'grows']);
  assert.deepEqual(portalProperty.keeps, ['preservation', 'regulation']);
  assert.deepEqual(portalProperty.grows, []);
});
