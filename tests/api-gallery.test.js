import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { draft, save, published } from './works-helpers.mjs';

let site;
test.beforeEach(async () => { site = await start(); });
test.afterEach(() => site.stop());

test('gallery lists only published, not hidden, with nickname and school', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const shown = await published(dana, { title: 'Shown' });
  await save(dana, draft({ title: 'Draft' }));
  const hidden = await published(dana, { title: 'Hidden' });
  site.db.run('UPDATE works SET hidden = 1 WHERE id = ?', hidden);
  const res = await dana.get('/gallery');
  assert.deepEqual(res.body.items.map(w => w.title), ['Shown']);
  const card = res.body.items[0];
  assert.equal(card.id, shown);
  assert.equal(card.nickname, 'Dana');
  assert.equal(card.school, 'Ort');
  assert.equal(card.hasPicture, true);
  assert.equal(JSON.stringify(res.body).includes('secret'), false);
});

test('gallery filters by area, property and text; pages of 24', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  await published(dana, { title: 'Green house', area: 'house', properties: ['keeps'] });
  await published(dana, { title: 'Sea ship', area: 'ship', properties: ['heals'] });
  assert.deepEqual((await dana.get('/gallery?area=house')).body.items.map(w => w.title), ['Green house']);
  assert.deepEqual((await dana.get('/gallery?property=heals')).body.items.map(w => w.title), ['Sea ship']);
  assert.deepEqual((await dana.get('/gallery?q=GREEN')).body.items.map(w => w.title), ['Green house']);
  for (let i = 0; i < 24; i++) site.db.run("INSERT INTO works (id, author, class, status, version, data, created, updated) VALUES (?, ?, ?, 'published', 1, ?, '', '')",
    'x' + i, dana.id, cls.id, JSON.stringify({ title: 'Filler ' + i, idea: '', area: 'other', properties: [], parents: [], picture: null }));
  const first = await dana.get('/gallery');
  assert.equal(first.body.items.length, 24);
  assert.equal(first.body.more, true);
  assert.equal((await dana.get('/gallery?page=2')).body.items.length, 2);
});

test('pending teacher and anonymous cannot see gallery', async () => {
  const pending = site.agent();
  await pending.post('/teacher/register', { name: 'P', email: 'p@x.y', password: 'pending-pass', school: 'S', city: 'C' });
  assert.equal((await pending.get('/gallery')).status, 403);
  assert.equal((await site.anonymous.get('/gallery')).status, 401);
});

test('lineage shows parents and children; hidden parent without title', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const parent = await published(noa, { title: 'Parent' });
  const child = (await save(dana, draft({ title: 'Child', parents: [parent] }))).body.id;
  let res = await noa.get('/works/' + parent + '/lineage');
  assert.deepEqual(res.body.children, [{ id: child, state: 'hidden' }], 'a draft child is hidden from others');
  res = await dana.get('/works/' + child + '/lineage');
  assert.deepEqual(res.body.parents, [{ id: parent, title: 'Parent', nickname: 'Noa' }]);
  await noa.post('/works/' + parent + '/unpublish');
  res = await dana.get('/works/' + child + '/lineage');
  assert.deepEqual(res.body.parents, [{ id: parent, state: 'hidden' }]);
  await noa.del('/works/' + parent);
  res = await dana.get('/works/' + child + '/lineage');
  assert.deepEqual(res.body.parents, [{ id: parent, state: 'deleted' }]);
  assert.equal((await dana.get('/gallery')).body.items.length, 0);
});

test('reviews on published works, notifications to the author', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  assert.equal((await noa.post('/works/' + id + '/reviews', { text: '' })).body.error, 'reviewLength');
  assert.equal((await noa.post('/works/' + id + '/reviews', { text: 'Cool ship!' })).status, 201);
  assert.equal((await cls.owner.post('/works/' + id + '/reviews', { text: 'Well done' })).status, 201);
  const list = await dana.get('/works/' + id + '/reviews');
  assert.deepEqual(list.body.map(r => [r.text, r.author, r.role]), [['Cool ship!', 'Noa', 'student'], ['Well done', 'Rina', 'teacher']]);
  const notes = await dana.get('/notifications');
  assert.equal(notes.body.filter(n => !n.read).length, 2);
  assert.equal(notes.body[0].kind, 'review');
  await dana.post('/notifications/read');
  assert.equal((await dana.get('/notifications')).body.filter(n => !n.read).length, 0);
  const draftId = (await save(dana, draft({ title: 'Draft' }))).body.id;
  assert.equal((await noa.post('/works/' + draftId + '/reviews', { text: 'hi' })).status, 404);
});

test('teacher answers a help request by review; author is told', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = (await save(dana, draft())).body.id;
  await dana.post('/works/' + id + '/help', { on: true });
  assert.equal((await cls.owner.post('/works/' + id + '/reviews', { text: 'Try a sponge' })).status, 201);
  const notes = await dana.get('/notifications');
  assert.equal(notes.body[0].kind, 'help');
});

test('review deleted by its author or admin, not by others', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  const review = (await noa.post('/works/' + id + '/reviews', { text: 'Nice' })).body.id;
  assert.equal((await dana.del('/reviews/' + review)).status, 404);
  assert.equal((await noa.del('/reviews/' + review)).status, 200);
  const again = (await noa.post('/works/' + id + '/reviews', { text: 'Again' })).body.id;
  assert.equal((await site.admin.del('/reviews/' + again)).status, 200);
  assert.equal((await dana.get('/works/' + id + '/reviews')).body.length, 0);
});

test('review rate limit', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  for (let i = 0; i < 10; i++) assert.equal((await noa.post('/works/' + id + '/reviews', { text: 'r' + i })).status, 201);
  const res = await noa.post('/works/' + id + '/reviews', { text: 'one more' });
  assert.equal(res.status, 429);
  assert.equal(res.body.error, 'rate');
});

test('admin hides reported work', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  assert.equal((await noa.post('/reports', { work: id, reason: 'personal', note: 'phone number' })).status, 201);
  assert.equal((await noa.post('/reports', { work: id, reason: 'bad' })).body.error, 'invalid');
  const reports = await site.admin.get('/admin/reports');
  assert.equal(reports.body.length, 1);
  assert.equal(reports.body[0].reason, 'personal');
  assert.equal(reports.body[0].work.title, 'Healing ship');
  assert.equal((await cls.owner.get('/admin/reports')).status, 403);
  assert.equal((await cls.owner.post('/admin/works/' + id + '/hide', { hidden: true })).status, 403);
  assert.equal((await site.admin.post('/admin/works/' + id + '/hide', { hidden: true })).status, 200);
  assert.equal((await noa.get('/gallery')).body.items.length, 0);
  assert.equal((await noa.get('/works/' + id)).status, 404);
  assert.equal((await site.admin.get('/works/' + id)).status, 200, 'admin still sees it');
  assert.equal((await site.admin.get('/admin/reports')).body.length, 0, 'hiding resolves the report');
  await site.admin.post('/admin/works/' + id + '/hide', { hidden: false });
  assert.equal((await noa.get('/gallery')).body.items.length, 1);
});

test('admin hides a reported review', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  const review = (await noa.post('/works/' + id + '/reviews', { text: 'rude words' })).body.id;
  await dana.post('/reports', { review, reason: 'rude', note: '' });
  assert.equal((await site.admin.get('/admin/reports')).body[0].review.text, 'rude words');
  await site.admin.post('/admin/reviews/' + review + '/hide', { hidden: true });
  assert.equal((await dana.get('/works/' + id + '/reviews')).body.length, 0);
});

test('report rate limit 20 per hour', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  for (let i = 0; i < 20; i++) assert.equal((await noa.post('/reports', { work: id, reason: 'other', note: String(i) })).status, 201);
  assert.equal((await noa.post('/reports', { work: id, reason: 'other', note: 'x' })).status, 429);
});

test('export has no names or text', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const parent = await published(noa, { title: 'Secret Title One' });
  await published(dana, { title: 'Secret Title Two', parents: [parent] });
  assert.equal((await dana.get('/admin/export')).status, 403);
  const res = await site.admin.get('/admin/export');
  const text = JSON.stringify(res.body);
  for (const word of ['Secret Title', 'Dana', 'Noa', 'Ort', 'secret']) assert.equal(text.includes(word), false, word);
  assert.equal(res.body.works.length, 2);
  const child = res.body.works.find(w => w.parents.length);
  assert.deepEqual(child.parents, [parent]);
  assert.deepEqual(child.portalProperties, ['recovery']);
  assert.ok(child.versions.every(v => /^[0-9a-f]{64}$/.test(v.fingerprint)));
  assert.ok(res.body.exportedAt);
});
