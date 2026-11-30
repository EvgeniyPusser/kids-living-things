import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';

let site;
test.beforeEach(async () => { site = await start(); });
test.afterEach(() => site.stop());

test('admin email registers as approved admin', async () => {
  const res = await site.admin.get('/session');
  assert.equal(res.body.user.role, 'admin');
  assert.equal(res.body.user.status, 'approved');
});

test('pending teacher cannot create a class, approved can', async () => {
  const rina = site.agent();
  const reg = await rina.post('/teacher/register', { name: 'Rina', email: 'Rina@School.test', password: 'teacher-pass', school: 'Ort', city: 'Haifa' });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.status, 'pending');
  let res = await rina.post('/classes', { name: 'Grade 10', school: 'Ort', age: 'teen' });
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'teacherPending');
  const pending = await site.admin.get('/admin/teachers?status=pending');
  assert.deepEqual(pending.body.map(t => t.email), ['rina@school.test']);
  assert.equal((await site.admin.post('/admin/teachers/' + reg.body.user.id + '/approve')).status, 200);
  res = await rina.post('/classes', { name: 'Grade 10', school: 'Ort', age: 'teen' });
  assert.equal(res.status, 201);
  assert.match(res.body.loginName, /^[a-z2-9]{5}$/);
  assert.match(res.body.joinCode, /^[A-Z2-9]{6}$/);
  assert.equal(res.body.joinOpen, true);
});

test('only admin approves teachers', async () => {
  const rina = await site.teacher('Rina');
  const other = site.agent();
  const reg = await other.post('/teacher/register', { name: 'Avi', email: 'avi@school.test', password: 'teacher-pass', school: 'X', city: 'Y' });
  assert.equal((await rina.post('/admin/teachers/' + reg.body.user.id + '/approve')).status, 403);
});

test('teacher registration validation and duplicate email', async () => {
  const a = site.agent();
  assert.equal((await a.post('/teacher/register', { name: 'A', email: 'a@b.c', password: 'short', school: 'S', city: 'C' })).body.error, 'passwordShort');
  assert.equal((await a.post('/teacher/register', { name: '', email: 'a@b.c', password: 'long-enough', school: 'S', city: 'C' })).body.error, 'fieldsRequired');
  assert.equal((await a.post('/teacher/register', { name: 'A', email: 'not-an-email', password: 'long-enough', school: 'S', city: 'C' })).body.error, 'emailInvalid');
  await a.post('/teacher/register', { name: 'A', email: 'a@b.c', password: 'long-enough', school: 'S', city: 'C' });
  const again = await site.agent().post('/teacher/register', { name: 'B', email: 'A@B.C', password: 'long-enough', school: 'S', city: 'C' });
  assert.equal(again.status, 409);
  assert.equal(again.body.error, 'emailTaken');
});

test('teacher logs in and out', async () => {
  await site.teacher('Rina');
  const a = site.agent();
  assert.equal((await a.post('/teacher/login', { email: 'rina@school.test', password: 'wrong-pass' })).body.error, 'wrongPassword');
  assert.equal((await a.post('/teacher/login', { email: 'RINA@school.test', password: 'teacher-pass' })).status, 200);
  assert.equal((await a.get('/session')).body.user.name, 'Rina');
  await a.post('/logout');
  assert.equal((await a.get('/session')).body.user, null);
});

test('student joins with code, logs in with login name', async () => {
  const cls = await site.classroom();
  const dana = site.agent();
  const join = await dana.post('/student/join', { joinCode: cls.joinCode.toLowerCase(), nickname: 'Dana', password: 'kid-pass' });
  assert.equal(join.status, 200);
  assert.equal(join.body.user.role, 'student');
  assert.equal(join.body.user.nickname, 'Dana');
  assert.equal(join.body.user.email, undefined);
  await dana.post('/logout');
  const login = await dana.post('/student/login', { loginName: cls.loginName.toUpperCase(), nickname: ' dana ', password: 'kid-pass' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.nickname, 'Dana');
});

test('nickname unique ignoring case and spaces', async () => {
  const cls = await site.classroom();
  await site.student(cls, 'Dana');
  const res = await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: ' dana ', password: 'kid-pass' });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'nicknameTaken');
  const bad = await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: '<b>', password: 'kid-pass' });
  assert.equal(bad.body.error, 'nicknameInvalid');
  const short = await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: 'Noa', password: '123' });
  assert.equal(short.body.error, 'passwordShort');
});

test('reissued code keeps existing students', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana');
  const fresh = await cls.owner.post('/classes/' + cls.id + '/code');
  assert.notEqual(fresh.body.joinCode, cls.joinCode);
  const old = await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: 'Noa', password: 'kid-pass' });
  assert.equal(old.status, 404);
  assert.equal(old.body.error, 'codeUnknown');
  await dana.post('/logout');
  assert.equal((await dana.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'kid-pass' })).status, 200);
});

test('closed joining refuses new students; closed class keeps logins', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana');
  await cls.owner.post('/classes/' + cls.id + '/join', { open: false });
  const res = await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: 'Noa', password: 'kid-pass' });
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'joinClosed');
  await cls.owner.post('/classes/' + cls.id + '/join', { open: true });
  assert.equal((await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: 'Noa', password: 'kid-pass' })).status, 200);
  await cls.owner.post('/classes/' + cls.id + '/close');
  assert.equal((await site.agent().post('/student/join', { joinCode: cls.joinCode, nickname: 'Ori', password: 'kid-pass' })).body.error, 'joinClosed');
  assert.equal((await cls.owner.post('/classes/' + cls.id + '/join', { open: true })).body.error, 'classClosed');
  assert.deepEqual((await cls.owner.get('/classes')).body.map(c => [c.id, c.closed, c.joinOpen]), [[cls.id, true, false]]);
  await dana.post('/logout');
  assert.equal((await dana.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'kid-pass' })).status, 200);
});

test('teacher sees students, sets consent and resets a password', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana', { consent: false });
  let list = await cls.owner.get('/classes/' + cls.id + '/students');
  assert.deepEqual(list.body.map(s => [s.nickname, s.consent]), [['Dana', false]]);
  await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/consent', { consent: true });
  list = await cls.owner.get('/classes/' + cls.id + '/students');
  assert.equal(list.body[0].consent, true);
  assert.equal((await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/password', { password: '12' })).body.error, 'passwordShort');
  assert.equal((await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/password', { password: 'new-kid-pass' })).status, 200);
  assert.equal((await dana.get('/session')).body.user, null, 'old sessions end after a reset');
  assert.equal((await dana.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'new-kid-pass' })).status, 200);
});

test('teacher of another class cannot reset password or see students', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana');
  const avi = await site.teacher('Avi');
  assert.equal((await avi.get('/classes/' + cls.id + '/students')).status, 404);
  assert.equal((await avi.post('/classes/' + cls.id + '/students/' + dana.id + '/password', { password: 'hacked-pass' })).status, 404);
  assert.equal((await avi.post('/classes/' + cls.id + '/code')).status, 404);
  assert.equal((await dana.get('/classes/' + cls.id + '/students')).status, 403);
});

test('consent locked after publish', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls, 'Dana');
  site.db.run("INSERT INTO works (id, author, class, status, version, data, created, updated) VALUES ('w1', ?, ?, 'published', 1, '{}', '', '')", dana.id, cls.id);
  const teacher = await cls.owner.post('/classes/' + cls.id + '/students/' + dana.id + '/consent', { consent: false });
  assert.equal(teacher.status, 409);
  assert.equal(teacher.body.error, 'consentLocked');
  assert.equal((await site.admin.post('/classes/' + cls.id + '/students/' + dana.id + '/consent', { consent: false })).status, 200);
});

test('login rate limit', async () => {
  const cls = await site.classroom();
  await site.student(cls, 'Dana');
  const a = site.agent();
  for (let i = 0; i < 10; i++) {
    assert.equal((await a.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'wrong' + i })).status, 401);
  }
  const res = await a.post('/student/login', { loginName: cls.loginName, nickname: 'Dana', password: 'kid-pass' });
  assert.equal(res.status, 429);
  assert.equal(res.body.error, 'rate');
});

test('json body required for posts', async () => {
  const res = await site.anonymous.call('POST', '/teacher/login', 'email=x', { 'Content-Type': 'application/x-www-form-urlencoded' });
  assert.equal(res.status, 415);
});

test('teacher deletes account only without classes', async () => {
  const cls = await site.classroom();
  assert.equal((await cls.owner.del('/account')).body.error, 'hasClasses');
  const avi = await site.teacher('Avi');
  assert.equal((await avi.del('/account')).status, 200);
  assert.equal((await avi.get('/session')).body.user, null);
});
