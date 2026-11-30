import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { draft, save, published } from './works-helpers.mjs';

let site;
test.beforeEach(async () => { site = await start(); });
test.afterEach(() => site.stop());

async function certificate(who, id) {
  return (await who.get('/works/' + id)).body.certificate;
}

test('anonymous verify shows no nickname or school', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  const number = await certificate(dana, id);
  const res = await site.anonymous.get('/verify/' + number);
  assert.equal(res.status, 200);
  assert.equal(res.body.number, number);
  assert.equal(res.body.title, 'Healing ship');
  assert.equal(res.body.state, 'ok');
  assert.match(res.body.fingerprint, /^[0-9a-f]{64}$/);
  assert.ok(res.body.savedAt);
  assert.equal(res.body.nickname, undefined);
  assert.equal(res.body.school, undefined);
  assert.equal(JSON.stringify(res.body).includes('secret'), false);
});

test('logged-in verify shows nickname and school', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  const res = await site.admin.get('/verify/' + await certificate(dana, id));
  assert.equal(res.body.nickname, 'Dana');
  assert.equal(res.body.school, 'Ort');
});

test('draft certificates and hidden works answer without a title', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const saved = (await save(dana, draft({ title: 'Just a draft' }))).body;
  assert.equal((await site.anonymous.get('/verify/' + saved.certificate)).body.state, 'private');
  const id = await published(dana);
  site.db.run('UPDATE works SET hidden = 1 WHERE id = ?', id);
  assert.equal((await site.anonymous.get('/verify/' + await certificate(dana, id))).body.state, 'private');
});

test('every version keeps its own fingerprint', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const first = (await save(dana, { title: 'Old name' })).body;
  await save(dana, { title: 'New name' }, first.id, 1);
  const old = await dana.get('/verify/' + first.certificate);
  assert.equal(old.body.title, 'Old name');
  assert.equal(old.body.fingerprint, first.fingerprint);
});

test('deleted work answers removed with fingerprint', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  const number = await certificate(dana, id);
  await dana.del('/works/' + id);
  const res = await site.anonymous.get('/verify/' + number);
  assert.equal(res.status, 200);
  assert.equal(res.body.state, 'removed');
  assert.equal(res.body.title, null);
  assert.match(res.body.fingerprint, /^[0-9a-f]{64}$/);
  const logged = await site.admin.get('/verify/' + number);
  assert.equal(logged.body.nickname, undefined, 'no name after deletion');
});

test('unknown number 404', async () => {
  assert.equal((await site.anonymous.get('/verify/FI-AAAAAAAA')).status, 404);
  assert.equal((await site.anonymous.get('/verify/nonsense')).status, 404);
});
