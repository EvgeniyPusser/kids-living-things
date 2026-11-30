import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { jpeg, webp, draft, save, picture, published } from './works-helpers.mjs';

let site;
test.beforeEach(async () => { site = await start(); });
test.afterEach(() => site.stop());

test('save draft returns fingerprint and FI- number', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const res = await save(dana, { title: 'Ship' });
  assert.equal(res.status, 201);
  assert.match(res.body.fingerprint, /^[0-9a-f]{64}$/);
  assert.match(res.body.certificate, /^FI-[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(res.body.version, 1);
  const again = await save(dana, { title: 'Ship 2' }, res.body.id, 1);
  assert.equal(again.body.version, 2);
  assert.notEqual(again.body.certificate, res.body.certificate);
  assert.notEqual(again.body.fingerprint, res.body.fingerprint);
  const mine = await dana.get('/works/' + res.body.id);
  assert.equal(mine.body.work.title, 'Ship 2');
  assert.equal(mine.body.versions.length, 2);
});

test('only students save works; title required', async () => {
  const cls = await site.classroom();
  assert.equal((await save(cls.owner, { title: 'x' })).status, 403);
  const dana = await site.student(cls);
  assert.equal((await save(dana, { title: '  ' })).body.error, 'titleRequired');
});

test('stale version refused', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const first = (await save(dana, { title: 'Ship' })).body;
  await save(dana, { title: 'Ship B' }, first.id, 1);
  const stale = await save(dana, { title: 'Ship C' }, first.id, 1);
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error, 'stale');
  assert.equal((await dana.get('/works/' + first.id)).body.work.title, 'Ship B');
});

test('another student cannot save over my work', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const mine = (await save(dana, { title: 'Ship' })).body;
  assert.equal((await save(noa, { title: 'Mine now' }, mine.id, 1)).status, 404);
});

test('publish without consent, then with consent', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana', { consent: false });
  const saved = (await save(dana, draft())).body;
  await picture(dana, saved.id);
  const res = await dana.post('/works/' + saved.id + '/publish');
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'consentMissing');
  await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/consent', { consent: true });
  assert.equal((await dana.post('/works/' + saved.id + '/publish')).status, 200);
  assert.equal((await dana.get('/works/' + saved.id)).body.status, 'published');
});

test('publish without picture', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const saved = (await save(dana, draft())).body;
  const res = await dana.post('/works/' + saved.id + '/publish');
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'pictureRequired');
});

test('closed part never leaves the server for non-authors', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  for (const who of [noa, cls.owner, site.admin]) {
    const res = await who.get('/works/' + id);
    assert.equal(res.status, 200);
    assert.equal(res.body.work.title, 'Healing ship');
    assert.equal(JSON.stringify(res.body).includes('closed'), false);
    assert.equal(JSON.stringify(res.body).includes('secret'), false);
  }
  const hidden = (await save(dana, draft({ title: 'Draft idea' }))).body;
  assert.equal((await noa.get('/works/' + hidden.id)).status, 404);
  assert.equal((await cls.owner.get('/works/' + hidden.id)).status, 404);
  assert.equal((await site.anonymous.get('/works/' + id)).status, 401);
  const author = await dana.get('/works/' + id);
  assert.equal(author.body.work.closed.details, 'secret details');
});

test('pending teacher sees nothing', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  const pending = site.agent();
  await pending.post('/teacher/register', { name: 'P', email: 'p@x.y', password: 'pending-pass', school: 'S', city: 'C' });
  assert.equal((await pending.get('/works/' + id)).status, 404);
});

test('teacher sees open part of help-requested draft, not the closed part', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const saved = (await save(dana, draft({ title: 'Need help' }))).body;
  assert.equal((await cls.owner.get('/works/' + saved.id)).status, 404);
  await dana.post('/works/' + saved.id + '/help', { on: true });
  const res = await cls.owner.get('/works/' + saved.id);
  assert.equal(res.status, 200);
  assert.equal(res.body.work.title, 'Need help');
  assert.equal(res.body.help, true);
  assert.equal(JSON.stringify(res.body).includes('secret'), false);
  const other = await site.teacher('Avi');
  assert.equal((await other.get('/works/' + saved.id)).status, 404);
  const list = await cls.owner.get('/classes/' + cls.id + '/students');
  assert.equal(list.body[0].helpRequests, 1);
});

test('picture refused if png, wrong bytes, or 400 KB + 1', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const saved = (await save(dana, draft())).body;
  assert.equal((await picture(dana, saved.id, jpeg(), 'image/png')).body.error, 'pictureInvalid');
  assert.equal((await picture(dana, saved.id, webp(), 'image/jpeg')).body.error, 'pictureInvalid');
  assert.equal((await picture(dana, saved.id, jpeg(400 * 1024 + 1))).status, 413);
  const ok = await picture(dana, saved.id, webp(400 * 1024), 'image/webp');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.version, 2, 'a new picture is a new version');
  const img = await dana.get('/works/' + saved.id + '/picture');
  assert.equal(img.status, 200);
  assert.equal(img.body.length, 400 * 1024);
});

test('picture of a draft is private, of a published work visible to signed-in', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const saved = (await save(dana, draft())).body;
  await picture(dana, saved.id);
  assert.equal((await noa.get('/works/' + saved.id + '/picture')).status, 404);
  await dana.post('/works/' + saved.id + '/publish');
  assert.equal((await noa.get('/works/' + saved.id + '/picture')).status, 200);
  assert.equal((await site.anonymous.get('/works/' + saved.id + '/picture')).status, 401);
});

test('parent must be visible, older, and lineage only grows', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const noaDraft = (await save(noa, draft())).body;
  assert.equal((await save(dana, draft({ parents: [noaDraft.id] }))).body.error, 'invalidParent');
  const noaPublic = await published(noa);
  const child = (await save(dana, draft({ parents: [noaPublic] }))).body;
  assert.equal(child.version, 1);
  const edited = await save(dana, draft({ parents: [] }), child.id, 1);
  assert.equal(edited.status, 200);
  assert.deepEqual((await dana.get('/works/' + child.id)).body.work.parents, [noaPublic]);
  // the older work cannot grow from the newer one (no cycles), nor from itself
  assert.equal((await save(noa, draft({ parents: [child.id] }), noaPublic, 2)).body.error, 'invalidParent');
  assert.equal((await save(dana, draft({ parents: [child.id] }), child.id, 2)).body.error, 'invalidParent');
});

test('unpublish returns to draft; hidden stays hidden after republish', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  await dana.post('/works/' + id + '/unpublish');
  assert.equal((await noa.get('/works/' + id)).status, 404);
  site.db.run('UPDATE works SET hidden = 1 WHERE id = ?', id);
  await dana.post('/works/' + id + '/publish');
  assert.equal((await noa.get('/works/' + id)).status, 404);
});

test('my works lists drafts and published with certificates', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  await published(dana);
  await save(dana, { title: 'Second' });
  const mine = await dana.get('/works/mine');
  assert.deepEqual(mine.body.map(w => w.status).sort(), ['draft', 'published']);
  for (const w of mine.body) assert.match(w.certificate, /^FI-[A-HJ-NP-Z2-9]{8}$/);
});

test('deleted work keeps fingerprints, loses content', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  assert.equal((await dana.del('/works/' + id)).status, 200);
  const versions = site.db.all('SELECT data, fingerprint FROM versions WHERE work = ?', id);
  assert.ok(versions.length >= 2);
  for (const v of versions) { assert.equal(v.data, null); assert.match(v.fingerprint, /^[0-9a-f]{64}$/); }
  const row = site.db.get('SELECT status, data, picture FROM works WHERE id = ?', id);
  assert.deepEqual([row.status, row.data, row.picture], ['deleted', null, null]);
  assert.equal((await dana.get('/works/' + id + '/picture')).status, 404);
  assert.equal((await dana.get('/works/' + id)).status, 404);
  assert.equal((await dana.get('/works/mine')).body.length, 0);
});

test('student deletes account: works emptied, nickname gone, login impossible', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  assert.equal((await dana.del('/account')).status, 200);
  assert.equal((await dana.get('/session')).body.user, null);
  assert.equal(site.db.get('SELECT status FROM works WHERE id = ?', id).status, 'deleted');
  assert.equal(site.db.get('SELECT nickname FROM students WHERE id = ?', dana.id).nickname, null);
  const login = await site.agent().post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'kid-pass' });
  assert.equal(login.status, 401);
  const rejoin = await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: 'Dana', password: 'kid-pass' });
  assert.equal(rejoin.status, 200, 'nickname free again');
});

test('teacher student list names the works that ask for help', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const saved = (await save(dana, draft({ title: 'Stuck here' }))).body;
  await dana.post('/works/' + saved.id + '/help', { on: true });
  const list = await cls.owner.get('/classes/' + cls.id + '/students');
  assert.deepEqual(list.body[0].helpWorks, [{ id: saved.id, title: 'Stuck here' }]);
});
