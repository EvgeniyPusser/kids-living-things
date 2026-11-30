// Small builders for tests that need works.
import assert from 'node:assert/strict';

export const jpeg = (size = 1000) => { const b = new Uint8Array(size); b.set([0xFF, 0xD8, 0xFF, 0xE0]); return b; };
export const webp = (size = 1000) => { const b = new Uint8Array(size); b.set([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')]); return b; };
export const draft = (extra = {}) => ({ title: 'Healing ship', idea: 'Closes holes in its hull', area: 'ship', properties: ['heals'], parents: [],
  closed: { how: { heals: { senses: 'secret water', does: 'secret foam', result: 'dry' } }, details: 'secret details' }, ...extra });
export const save = (who, work, id, version) => who.post('/works', { work, id, version });
export const picture = (who, id, bytes = jpeg(), type = 'image/jpeg') => who.call('POST', '/works/' + id + '/picture', bytes, { 'Content-Type': type });

export async function published(who, extra) {
  const saved = (await save(who, draft(extra))).body;
  await picture(who, saved.id);
  const res = await who.post('/works/' + saved.id + '/publish');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return saved.id;
}
