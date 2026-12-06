// The Supabase functions (supabase/migrations/*_kids.sql) on a real Postgres: the same rules as the local server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, caller, addAuthUser } from './sql/pglite.mjs';
import { canonical, sha256 } from '../shared/fingerprint.js';

const jpeg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(40, 1)]).toString('base64');
const full = { title: 'Ship that heals', idea: 'Its hull closes cracks by itself', area: 'ship', properties: ['heals'], parents: [],
  closed: { how: { heals: { senses: 'a crack', does: 'fills it', result: 'no leak' } }, details: 'secret recipe' } };

async function world() {
  const db = await makeDb();
  const call = caller(db);
  const adminId = await addAuthUser(db, 'boss@test.local');
  await db.query("insert into kids_admins (email) values ('boss@test.local')");
  await call(adminId, 'staff_join', { p_name: 'Boss', p_school: 'LT', p_city: 'Haifa' });
  const teacherId = await addAuthUser(db, 'rina@school.test');
  const joined = await call(teacherId, 'staff_join', { p_name: 'Rina', p_school: 'Ort', p_city: 'Haifa' });
  await call(adminId, 'approve_teacher', { p_token: null, p_id: teacherId });
  const cls = await call(teacherId, 'create_class', { p_token: null, p_name: '10b', p_school: 'Ort', p_age: 'teen' });
  const kid = async (nick, pass = 'kid-pass') => (await call(null, 'student_join', { p_code: cls.joinCode, p_nickname: nick, p_password: pass })).token;
  return { db, call, adminId, teacherId, joined, cls, kid };
}

test('a teacher signs up, waits for approval, then opens a class', async () => {
  const db = await makeDb();
  const call = caller(db);
  const id = await addAuthUser(db, 'new@school.test');
  assert.deepEqual(await call(id, 'session', { p_token: null }), { user: null, profileMissing: true });
  const { user } = await call(id, 'staff_join', { p_name: 'New', p_school: 'S', p_city: 'C' });
  assert.equal(user.role, 'teacher');
  assert.equal(user.status, 'pending');
  await assert.rejects(call(id, 'create_class', { p_token: null, p_name: 'a', p_school: 'b', p_age: 'teen' }), { message: 'teacherPending' });
  await assert.rejects(call(id, 'admin_teachers', { p_token: null, p_status: 'pending' }), { message: 'forbidden' });
  await assert.rejects(call(null, 'staff_join', { p_name: 'x', p_school: 'y', p_city: 'z' }), { message: 'signIn' });
});

test('an email listed in kids_admins becomes the admin and approves teachers', async () => {
  const { call, adminId, teacherId, joined, cls } = await world();
  assert.equal((await call(adminId, 'session', { p_token: null })).user.role, 'admin');
  assert.equal(joined.user.status, 'pending');
  assert.equal((await call(teacherId, 'session', { p_token: null })).user.status, 'approved');
  assert.match(cls.joinCode, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.match(cls.loginName, /^[a-hj-np-z2-9]{5}$/);
  const list = await call(teacherId, 'classes_list', { p_token: null });
  assert.equal(list.length, 1);
});

test('a child joins with the code, signs in with class name + nickname + password, wrong ones are refused', async () => {
  const { call, cls, kid } = await world();
  const token = await kid('Dana');
  const { user } = await call(null, 'session', { p_token: token });
  assert.equal(user.nickname, 'Dana');
  assert.equal(user.className, '10b');
  await assert.rejects(kid('dana'), { message: 'nicknameTaken' });
  await assert.rejects(kid('x'), { message: 'nicknameInvalid' });
  assert.deepEqual(await call(null, 'student_join', { p_code: 'ZZZZZZ', p_nickname: 'Mia', p_password: 'kid-pass' }), { error: 'codeUnknown' });
  const login = await call(null, 'student_login', { p_login: cls.loginName.toUpperCase(), p_nickname: 'DANA', p_password: 'kid-pass' });
  assert.match(login.token, /^[0-9a-f]{64}$/);
  assert.deepEqual(await call(null, 'student_login', { p_login: cls.loginName, p_nickname: 'Dana', p_password: 'nope-nope' }), { error: 'wrongPassword' });
  await call(null, 'logout', { p_token: token });
  assert.equal((await call(null, 'session', { p_token: token })).user, null);
});

test('ten wrong sign-ins from one address are stopped with "rate"', async () => {
  const { call, cls } = await world();
  for (let i = 0; i < 10; i++) await call(null, 'student_login', { p_login: cls.loginName, p_nickname: 'Nobody', p_password: 'wrong-one' });
  await assert.rejects(call(null, 'student_login', { p_login: cls.loginName, p_nickname: 'Nobody', p_password: 'wrong-one' }), { message: 'rate' });
});

test('save, picture, versions with a fingerprint the browser can recompute, publish needs consent', async () => {
  const { call, teacherId, cls, kid } = await world();
  const token = await kid('Dana');
  const saved = await call(null, 'save_work', { p_token: token, p_work: full, p_id: null, p_version: null });
  assert.equal(saved.version, 1);
  assert.match(saved.certificate, /^FI-[A-HJ-NP-Z2-9]{8}$/);
  const work = await call(null, 'work', { p_token: token, p_id: saved.id });
  const expected = await sha256(new TextEncoder().encode(canonical({ work: work.work, version: 1, savedAt: saved.savedAt })));
  assert.equal(saved.fingerprint, expected);
  assert.equal(work.work.closed.details, 'secret recipe');

  await assert.rejects(call(null, 'publish', { p_token: token, p_id: saved.id }), { message: 'consentMissing' });
  const [student] = await call(teacherId, 'class_students', { p_token: null, p_id: cls.id });
  await call(teacherId, 'set_consent', { p_token: null, p_class: cls.id, p_student: student.id, p_consent: true });
  await assert.rejects(call(null, 'publish', { p_token: token, p_id: saved.id }), { message: 'pictureRequired' });
  await assert.rejects(call(null, 'set_picture', { p_token: token, p_id: saved.id, p_type: 'image/png', p_data: jpeg }), { message: 'pictureInvalid' });
  const pic = await call(null, 'set_picture', { p_token: token, p_id: saved.id, p_type: 'image/jpeg', p_data: jpeg });
  assert.equal(pic.version, 2);
  await call(null, 'publish', { p_token: token, p_id: saved.id });
  assert.equal((await call(null, 'picture', { p_token: token, p_id: saved.id })).data, jpeg);
  await assert.rejects(call(null, 'save_work', { p_token: token, p_work: full, p_id: saved.id, p_version: 1 }), { message: 'stale' });
  await assert.rejects(call(null, 'save_work', { p_token: token, p_work: { ...full, idea: '' }, p_id: saved.id, p_version: 2 }), { message: 'ideaRequired' });
  const mine = await call(null, 'my_works', { p_token: token });
  assert.equal(mine[0].status, 'published');
  assert.equal(mine[0].hasPicture, true);
});

test('others see only the open part of a published work; drafts stay with the author', async () => {
  const { call, teacherId, cls, kid } = await world();
  const dana = await kid('Dana');
  const omer = await kid('Omer');
  const draft = await call(null, 'save_work', { p_token: dana, p_work: full, p_id: null, p_version: null });
  await assert.rejects(call(null, 'work', { p_token: omer, p_id: draft.id }), { message: 'missing' });
  await assert.rejects(call(null, 'work', { p_token: null, p_id: draft.id }), { message: 'signIn' });
  const [student] = await call(teacherId, 'class_students', { p_token: null, p_id: cls.id });
  await call(teacherId, 'set_consent', { p_token: null, p_class: cls.id, p_student: student.id, p_consent: true });
  await call(null, 'set_picture', { p_token: dana, p_id: draft.id, p_type: 'image/jpeg', p_data: jpeg });
  await call(null, 'publish', { p_token: dana, p_id: draft.id });
  const seen = await call(null, 'work', { p_token: omer, p_id: draft.id });
  assert.equal('closed' in seen.work, false);
  assert.equal(JSON.stringify(seen).includes('secret'), false);
  const gallery = await call(null, 'gallery', { p_token: omer, p_area: '', p_property: '', p_q: 'HEALS', p_page: 1 });
  assert.equal(gallery.items.length, 1);
  assert.equal(gallery.items[0].nickname, 'Dana');
  assert.equal((await call(null, 'gallery', { p_token: omer, p_area: 'city', p_property: '', p_q: '', p_page: 1 })).items.length, 0);
});

test('grew from: only older visible works, a recorded parent is never dropped, lineage shows both ways', async () => {
  const { call, teacherId, cls, kid } = await world();
  const dana = await kid('Dana');
  const a = await call(null, 'save_work', { p_token: dana, p_work: { title: 'First' }, p_id: null, p_version: null });
  const b = await call(null, 'save_work', { p_token: dana, p_work: { title: 'Second', parents: [a.id] }, p_id: null, p_version: null });
  await assert.rejects(call(null, 'save_work', { p_token: dana, p_work: { title: 'First', parents: [b.id] }, p_id: a.id, p_version: 1 }), { message: 'invalidParent' });
  const again = await call(null, 'save_work', { p_token: dana, p_work: { title: 'Second v2', parents: [] }, p_id: b.id, p_version: 1 });
  assert.deepEqual((await call(null, 'work', { p_token: dana, p_id: b.id })).work.parents, [a.id]);
  assert.equal(again.version, 2);
  const lineage = await call(null, 'lineage', { p_token: dana, p_id: a.id });
  assert.equal(lineage.children[0].title, 'Second v2');
  void teacherId; void cls;
});

test('reviews: a teacher from another school may not write to children; notifications reach the author', async () => {
  const { db, call, adminId, teacherId, cls, kid } = await world();
  const dana = await kid('Dana');
  const omer = await kid('Omer');
  const w = await call(null, 'save_work', { p_token: dana, p_work: full, p_id: null, p_version: null });
  const [student] = await call(teacherId, 'class_students', { p_token: null, p_id: cls.id });
  await call(teacherId, 'set_consent', { p_token: null, p_class: cls.id, p_student: student.id, p_consent: true });
  await call(null, 'set_picture', { p_token: dana, p_id: w.id, p_type: 'image/jpeg', p_data: jpeg });
  await call(null, 'publish', { p_token: dana, p_id: w.id });
  const stranger = await addAuthUser(db, 'other@school.test');
  await call(stranger, 'staff_join', { p_name: 'Other', p_school: 'X', p_city: 'Y' });
  await call(adminId, 'approve_teacher', { p_token: null, p_id: stranger });
  await assert.rejects(call(stranger, 'add_review', { p_token: null, p_id: w.id, p_text: 'hi' }), { message: 'forbidden' });
  const review = await call(null, 'add_review', { p_token: omer, p_id: w.id, p_text: 'Cool ship!' });
  const notes = await call(null, 'notifications', { p_token: dana });
  assert.equal(notes[0].kind, 'review');
  assert.equal(notes[0].text, 'Cool ship!');
  await call(null, 'report', { p_token: dana, p_work: null, p_review: review.id, p_reason: 'rude', p_note: '' });
  const reports = await call(adminId, 'admin_reports', { p_token: null });
  assert.equal(reports[0].review.text, 'Cool ship!');
  await call(adminId, 'hide_review', { p_token: null, p_id: review.id, p_hidden: true });
  assert.equal((await call(null, 'notifications', { p_token: dana })).length, 0);
  assert.equal((await call(null, 'reviews', { p_token: dana, p_id: w.id })).length, 0);
});

test('teacher reset: the child sees nothing until choosing a new password, and is told', async () => {
  const { call, teacherId, cls, kid } = await world();
  const dana = await kid('Dana');
  const [student] = await call(teacherId, 'class_students', { p_token: null, p_id: cls.id });
  await call(teacherId, 'reset_password', { p_token: null, p_class: cls.id, p_student: student.id, p_password: 'temp-123' });
  assert.equal((await call(null, 'session', { p_token: dana })).user, null);
  const { token } = await call(null, 'student_login', { p_login: cls.loginName, p_nickname: 'Dana', p_password: 'temp-123' });
  assert.equal((await call(null, 'session', { p_token: token })).user.mustChange, true);
  await assert.rejects(call(null, 'my_works', { p_token: token }), { message: 'passwordChange' });
  await assert.rejects(call(null, 'student_password', { p_token: token, p_current: null, p_password: 'temp-123' }), { message: 'samePassword' });
  await call(null, 'student_password', { p_token: token, p_current: null, p_password: 'my-own-pass' });
  const notes = await call(null, 'notifications', { p_token: token });
  assert.equal(notes[0].kind, 'passwordReset');
});

test('certificate check: title only for published works, nickname only for members, removed after deletion', async () => {
  const { call, teacherId, cls, kid } = await world();
  const dana = await kid('Dana');
  const w = await call(null, 'save_work', { p_token: dana, p_work: full, p_id: null, p_version: null });
  const draft = await call(null, 'verify', { p_token: null, p_number: w.certificate.toLowerCase() });
  assert.equal(draft.state, 'private');
  assert.equal(draft.title, null);
  assert.equal((await call(null, 'verify', { p_token: dana, p_number: w.certificate })).title, 'Ship that heals');
  const [student] = await call(teacherId, 'class_students', { p_token: null, p_id: cls.id });
  await call(teacherId, 'set_consent', { p_token: null, p_class: cls.id, p_student: student.id, p_consent: true });
  const pic = await call(null, 'set_picture', { p_token: dana, p_id: w.id, p_type: 'image/jpeg', p_data: jpeg });
  await call(null, 'publish', { p_token: dana, p_id: w.id });
  const open = await call(null, 'verify', { p_token: null, p_number: pic.certificate });
  assert.equal(open.title, 'Ship that heals');
  assert.equal(open.nickname, undefined);
  await call(null, 'delete_work', { p_token: dana, p_id: w.id });
  assert.equal((await call(null, 'verify', { p_token: null, p_number: pic.certificate })).state, 'removed');
  await assert.rejects(call(null, 'verify', { p_token: null, p_number: 'FI-NOPE1234' }), { message: 'missing' });
});

test('research export keeps structure only; deleting an account removes the child', async () => {
  const { call, adminId, kid } = await world();
  const dana = await kid('Dana');
  await call(null, 'save_work', { p_token: dana, p_work: full, p_id: null, p_version: null });
  await call(null, 'delete_account', { p_token: dana });
  assert.equal((await call(null, 'session', { p_token: dana })).user, null);
  const data = await call(adminId, 'export', { p_token: null });
  assert.equal(data.works[0].status, 'deleted');
  assert.deepEqual(data.works[0].portalProperties, ['recovery']);
  assert.equal(JSON.stringify(data).includes('Ship'), false);
});

test('kids tables are closed to the anon and authenticated roles', async () => {
  const { db } = await world();
  const { rows } = await db.query(`select count(*)::int as n from information_schema.role_table_grants
    where table_name like 'kids_%' and grantee in ('anon', 'authenticated')`);
  assert.equal(rows[0].n, 0);
  const rls = await db.query(`select count(*)::int as n from pg_class where relname like 'kids_%' and relkind = 'r' and not relrowsecurity`);
  assert.equal(rls.rows[0].n, 0);
});

test('a picture with a face waits for the class teacher; others see the work without it until approval', async () => {
  const { call, db, adminId, teacherId, cls, kid } = await world();
  const dana = await kid('Dana');
  const omer = await kid('Omer');
  const saved = await call(null, 'save_work', { p_token: dana, p_work: full, p_id: null, p_version: null });
  const [student] = await call(teacherId, 'class_students', { p_token: null, p_id: cls.id });
  await call(teacherId, 'set_consent', { p_token: null, p_class: cls.id, p_student: student.id, p_consent: true });
  await call(null, 'set_picture', { p_token: dana, p_id: saved.id, p_type: 'image/jpeg', p_data: jpeg, p_face: true });
  await call(null, 'publish', { p_token: dana, p_id: saved.id });

  // Others: the work is there, the picture is not.
  const seen = await call(null, 'work', { p_token: omer, p_id: saved.id });
  assert.equal(seen.work.picture, null);
  assert.equal('pictureState' in seen, false);
  await assert.rejects(call(null, 'picture', { p_token: omer, p_id: saved.id }), { message: 'missing' });
  const gallery = await call(null, 'gallery', { p_token: omer, p_area: '', p_property: '', p_q: '', p_page: 1 });
  assert.equal(gallery.items[0].hasPicture, false);
  // The author sees it and knows it waits.
  assert.equal((await call(null, 'work', { p_token: dana, p_id: saved.id })).pictureState, 'face');
  assert.equal((await call(null, 'my_works', { p_token: dana }))[0].pictureState, 'face');
  assert.ok((await call(null, 'picture', { p_token: dana, p_id: saved.id })).data);

  // Another teacher does not get it in the queue and may not decide.
  const otherId = await addAuthUser(db, 'other@school.test');
  await call(otherId, 'staff_join', { p_name: 'Other', p_school: 'X', p_city: 'Y' });
  await call(adminId, 'approve_teacher', { p_token: null, p_id: otherId });
  assert.deepEqual(await call(otherId, 'face_queue', { p_token: null }), []);
  await assert.rejects(call(otherId, 'face_decide', { p_token: null, p_id: saved.id, p_approve: true }), { message: 'missing' });
  await assert.rejects(call(null, 'face_queue', { p_token: omer }), { message: 'forbidden' });

  // The class teacher sees it in the queue, sees the picture, approves: now everyone sees it.
  const queue = await call(teacherId, 'face_queue', { p_token: null });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].nickname, 'Dana');
  assert.ok((await call(teacherId, 'picture', { p_token: null, p_id: saved.id })).data);
  await call(teacherId, 'face_decide', { p_token: null, p_id: saved.id, p_approve: true });
  assert.deepEqual(await call(teacherId, 'face_queue', { p_token: null }), []);
  assert.ok((await call(null, 'picture', { p_token: omer, p_id: saved.id })).data);
  assert.equal((await call(null, 'gallery', { p_token: omer, p_area: '', p_property: '', p_q: '', p_page: 1 })).items[0].hasPicture, true);

  // Rejected: hidden from others again; a new picture without a face is open at once.
  await call(teacherId, 'face_decide', { p_token: null, p_id: saved.id, p_approve: false });
  await assert.rejects(call(null, 'picture', { p_token: omer, p_id: saved.id }), { message: 'missing' });
  assert.equal((await call(null, 'work', { p_token: dana, p_id: saved.id })).pictureState, 'rejected');
  await call(null, 'set_picture', { p_token: dana, p_id: saved.id, p_type: 'image/jpeg', p_data: jpeg });
  assert.ok((await call(null, 'picture', { p_token: omer, p_id: saved.id })).data);
  assert.equal('pictureState' in (await call(null, 'work', { p_token: dana, p_id: saved.id })), false);
});
