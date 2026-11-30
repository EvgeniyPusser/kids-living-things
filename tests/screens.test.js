import test from 'node:test';
import assert from 'node:assert/strict';
import { t as translate } from '../shared/i18n.js';
import * as teacher from '../web/screens/teacher.js';
import * as admin from '../web/screens/admin.js';

const t = key => translate(key, 'en');
const student = { id: 's1', role: 'student', status: 'approved', nickname: 'Dana' };
const teacherUser = { id: 't1', role: 'teacher', status: 'approved', name: 'Rina' };

test('a student left signed in does not hide the teacher sign-in form', async () => {
  const html = await teacher.render({ t, user: student, lang: 'en' });
  assert.match(html, /id="tlogin"/);
  assert.match(html, /Dana/);
});

test('someone else signed in does not hide the admin sign-in form', async () => {
  for (const user of [student, teacherUser]) {
    const html = await admin.render({ t, user, lang: 'en' });
    assert.match(html, /id="alogin"/);
  }
});
