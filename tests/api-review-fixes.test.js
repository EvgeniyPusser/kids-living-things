// Tests for the findings of the final review (each failed before its fix).
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { draft, save, published } from './works-helpers.mjs';

let site;
test.beforeEach(async () => { site = await start(); });
test.afterEach(() => site.stop());

test('certificate numbers are random, not a counter', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const a = (await save(dana, { title: 'A' })).body.certificate;
  const b = (await save(dana, { title: 'B' })).body.certificate;
  assert.match(a, /^FI-[A-HJ-NP-Z2-9]{8}$/);
  assert.match(b, /^FI-[A-HJ-NP-Z2-9]{8}$/);
  assert.notEqual(a, b);
});

test('verify shows no draft title to anyone but the author', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana', { consent: false });
  const noa = await site.student(cls, 'Noa');
  const saved = (await save(dana, { title: 'Dana Cohen 054-1234567' })).body;
  for (const who of [site.anonymous, noa, cls.owner]) {
    const res = await who.get('/verify/' + saved.certificate);
    assert.equal(res.status, 200);
    assert.equal(res.body.title, null);
    assert.equal(res.body.state, 'private');
    assert.equal(res.body.nickname, undefined);
    assert.match(res.body.fingerprint, /^[0-9a-f]{64}$/);
  }
  assert.equal((await dana.get('/verify/' + saved.certificate)).body.title, 'Dana Cohen 054-1234567');
});

test('verify of a hidden work shows no title; old versions show the current title', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana, { title: 'Dana Cohen ship' });
  const old = (await dana.get('/works/' + id)).body.certificate;
  site.db.run('UPDATE works SET hidden = 1 WHERE id = ?', id);
  assert.equal((await site.anonymous.get('/verify/' + old)).body.title, null);
  site.db.run('UPDATE works SET hidden = 0 WHERE id = ?', id);
  const v = (await dana.get('/works/' + id)).body.version;
  await save(dana, draft({ title: 'Ship' }), id, v);
  assert.equal((await site.anonymous.get('/verify/' + old)).body.title, 'Ship');
});

test('verify is rate limited', async () => {
  for (let i = 0; i < 60; i++) await site.anonymous.get('/verify/FI-AAAAAAA' + (i % 10));
  assert.equal((await site.anonymous.get('/verify/FI-AAAAAAAA')).status, 429);
});

test('teacher-set password is temporary: the student must choose a new one first', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = (await save(dana, draft())).body.id;
  await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/password', { password: 'temp-pass' });
  const login = await dana.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'temp-pass' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.mustChange, true);
  const blocked = await dana.get('/works/' + id);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.error, 'passwordChange');
  assert.equal((await dana.get('/works/mine')).body.error, 'passwordChange');
  assert.equal((await dana.post('/student/password', { password: 'temp-pass' })).body.error, 'samePassword');
  assert.equal((await dana.post('/student/password', { password: 'my-own-pass' })).status, 200);
  assert.equal((await dana.get('/works/' + id)).status, 200);
  const news = (await dana.get('/notifications')).body;
  assert.ok(news.some(n => n.kind === 'passwordReset'));
});

test('student changes own password with the current one', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  assert.equal((await dana.post('/student/password', { current: 'wrong', password: 'new-pass-1' })).body.error, 'wrongPassword');
  assert.equal((await dana.post('/student/password', { current: 'kid-pass', password: 'new-pass-1' })).status, 200);
  await dana.post('/logout');
  assert.equal((await dana.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'new-pass-1' })).status, 200);
});

test('a hidden review leaves the author news', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const noa = await site.student(cls, 'Noa');
  const id = await published(dana);
  const review = (await noa.post('/works/' + id + '/reviews', { text: 'rude insult' })).body.id;
  await site.admin.post('/admin/reviews/' + review + '/hide', { hidden: true });
  const news = (await dana.get('/notifications')).body;
  assert.equal(JSON.stringify(news).includes('rude insult'), false);
  assert.equal(news.filter(n => n.kind === 'review').length, 0);
});

test('only own-class teachers review a child work; students and admin may', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const id = await published(dana);
  const stranger = await site.teacher('Avi');
  assert.equal((await stranger.post('/works/' + id + '/reviews', { text: 'Hello kid' })).status, 403);
  assert.equal((await cls.owner.post('/works/' + id + '/reviews', { text: 'Well done' })).status, 201);
  assert.equal((await site.admin.post('/works/' + id + '/reviews', { text: 'Great' })).status, 201);
});

test('closed classes stay in the teacher list, marked closed, with students reachable', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  await cls.owner.post('/classes/' + cls.id + '/close');
  const list = (await cls.owner.get('/classes')).body;
  assert.deepEqual(list.map(c => [c.id, c.closed]), [[cls.id, true]]);
  assert.equal((await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/password', { password: 'temp-pass' })).status, 200);
});
