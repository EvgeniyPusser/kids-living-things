import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonical, fingerprint, certificateNumber } from '../shared/fingerprint.js';

test('same content, different key order → same fingerprint', async () => {
  assert.equal(await fingerprint({ a: 1, b: { y: [1, 2], x: 'ש' } }), await fingerprint({ b: { x: 'ש', y: [1, 2] }, a: 1 }));
});

test('one changed letter → different fingerprint', async () => {
  assert.notEqual(await fingerprint({ title: 'Ship' }), await fingerprint({ title: 'Shop' }));
});

test('known vector', async () => {
  assert.equal(canonical({ b: 2, a: 1 }), '{"a":1,"b":2}');
  assert.equal(await fingerprint({ a: 1 }), createHash('sha256').update('{"a":1}').digest('hex'));
  assert.match(await fingerprint({}), /^[0-9a-f]{64}$/);
});

test('certificate number is random', () => {
  const seen = new Set(Array.from({ length: 100 }, () => certificateNumber()));
  assert.equal(seen.size, 100);
  for (const n of seen) assert.match(n, /^FI-[A-HJ-NP-Z2-9]{8}$/);
});
