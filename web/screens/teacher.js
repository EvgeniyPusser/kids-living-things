// The teacher's room: classes, codes, students, parental consent, new passwords, help requests.
// The teacher opens the door; there is nothing here to grade, edit or reject a child's work.
// One exception (2026-12-06): a picture with a person's face is shown to others only after the teacher approves it.
import { esc, userText, onSubmit, errorBox, notice, errorText } from '../ui.js';
import { teacherForms, mountTeacherForms } from './auth.js';
import { pictureAttrs } from '../cards.js';

// Pictures with a face wait here for the class teacher, who holds the parents' consent (decision 2026-12-06).
const faceQueue = (t, faces) => faces.length ? '<section class="card" id="faces" style="margin-block-end:24px"><h2 style="margin-block-start:0">' +
  esc(t('facesTitle')) + ' (' + faces.length + ')</h2><p class="muted small">' + esc(t('facesHint')) + '</p><div class="grid">' +
  faces.map(f => '<div class="card" data-face-work="' + esc(f.id) + '"><a href="#/work/' + esc(f.id) + '"><img class="picture-preview" style="inline-size:100%" alt="" ' +
    pictureAttrs(f.id, f.picture.slice(0, 12)) + '></a><p><strong dir="auto">' + esc(f.title) + '</strong><br><span class="muted small"><span dir="auto">' +
    esc(f.nickname) + '</span> · <span dir="auto">' + esc(f.className) + '</span></span></p><div class="actions">' +
    '<button class="button" data-face="1">' + esc(t('faceApprove')) + '</button><button class="button secondary" data-face="0">' + esc(t('faceReject')) + '</button></div>' +
    '<div data-error></div></div>').join('') + '</div></section>' : '';


const profileForm = t => '<h1>' + esc(t('teacherTitle')) + '</h1><p>' + esc(t('profileHint')) + '</p><form class="card stack" id="profile">' +
  ['name', 'school', 'city'].map(f => '<label>' + esc(t(f)) + '<input type="text" name="' + f + '" required maxlength="120" dir="auto"></label>').join('') +
  errorBox + '<button class="button sun" type="submit">' + esc(t('saveProfile')) + '</button></form>';

export async function render(ctx) {
  const { t, user, backend } = ctx;
  // A child still signed in on this computer must not block the teacher's door.
  // Signed in with a Living Things account that has no kids profile yet: a few details first.
  if (!user && ctx.profileMissing) return profileForm(t);
  if (!user || user.role === 'student') return teacherForms(t, user);
  if (user.status !== 'approved') return '<h1>' + esc(t('teacherTitle')) + '</h1>' + notice(t('pendingNote'));
  if (ctx.view === 'class') return classPage(ctx, await backend.classInfo(ctx.params[0]), await backend.students(ctx.params[0]));
  const [classes, faces] = await Promise.all([backend.classes(), backend.faceQueue()]);
  return faceQueue(t, faces) + '<h1>' + esc(t('myClasses')) + '</h1>' +
    (classes.length ? '<div class="grid">' + classes.map(c => '<a class="card" href="#/teacher/class/' + esc(c.id) + '"><h3 dir="auto">' + esc(c.name) + '</h3>' +
      '<p class="muted" dir="auto">' + esc(c.school) + ' · ' + esc(t('age_' + c.age)) + '</p>' +
      '<span class="chip ' + (c.joinOpen ? '' : 'coral') + '">' + esc(t(c.closed ? 'classClosed' : c.joinOpen ? 'joinOpen' : 'joinShut')) + '</span></a>').join('') + '</div>'
      : '<p class="muted">' + esc(t('noClasses')) + '</p>') +
    '<form class="card stack" id="newclass" style="margin-block-start:24px"><h2>' + esc(t('newClass')) + '</h2>' +
    '<label>' + esc(t('className')) + '<input type="text" name="name" required maxlength="80" dir="auto"></label>' +
    '<label>' + esc(t('school')) + '<input type="text" name="school" required maxlength="120" dir="auto" value="' + esc(user.school) + '"></label>' +
    '<label>' + esc(t('age')) + '<select name="age"><option value="teen">' + esc(t('age_teen')) + '</option>' +
    '<option value="young">' + esc(t('age_young')) + ' ' + esc(t('ageYoungSoon')) + '</option></select></label>' +
    errorBox + '<button class="button" type="submit">' + esc(t('create')) + '</button></form>';
}

function classPage({ t }, cls, students) {
  const card = '<section class="card" id="card"><h2>' + esc(t('howToJoin')) + ' — <span dir="auto">' + esc(cls.name) + '</span></h2>' +
    '<div class="two"><div><p class="muted">' + esc(t('joinCode')) + '</p><span class="code-big">' + esc(cls.joinCode) + '</span></div>' +
    '<div><p class="muted">' + esc(t('loginName')) + '</p><span class="code-big">' + esc(cls.loginName) + '</span></div></div>' +
    '<p style="margin-block-start:12px">' + esc(t('howToJoinSteps')) + '</p><p class="mono">' + esc(location.origin) + '</p></section>';
  const controls = '<div class="actions no-print">' +
    '<button class="button secondary" data-act="print">' + esc(t('printCard')) + '</button>' +
    (cls.closed ? '' : '<button class="button secondary" data-act="code">' + esc(t('newCode')) + '</button>' +
      '<button class="button secondary" data-act="join" data-open="' + (cls.joinOpen ? '0' : '1') + '">' + esc(t(cls.joinOpen ? 'shutJoin' : 'openJoin')) + '</button>' +
      '<button class="button danger" data-act="close">' + esc(t('closeClass')) + '</button>') +
    '</div><p class="muted small no-print">' + esc(t('newCodeHint')) + '</p><div data-confirm class="no-print"></div>';
  const rows = students.map(s => '<tr data-student="' + esc(s.id) + '"><td>' + userText(s.nickname) + '</td>' +
    '<td><label class="check"><input type="checkbox" data-consent ' + (s.consent ? 'checked' : '') + '> ' + esc(t('consent')) + '</label></td>' +
    '<td>' + s.published + '</td>' +
    '<td>' + s.helpWorks.map(w => '<a class="chip sun" href="#/work/' + esc(w.id) + '" dir="auto">' + esc(w.title) + '</a>').join(' ') + '</td>' +
    '<td><form class="actions" data-password style="margin:0"><input type="text" name="password" minlength="6" required placeholder="' + esc(t('newPassword')) +
    '" dir="ltr" style="inline-size:150px" autocomplete="off"><button class="button secondary" type="submit">' + esc(t('setPassword')) + '</button>' + errorBox + '</form></td></tr>').join('');
  return '<p class="no-print"><a href="#/teacher"><span class="back"></span>' + esc(t('myClasses')) + '</a></p>' + card + controls +
    '<h2 class="no-print">' + esc(t('students')) + '</h2><p class="muted small no-print">' + esc(t('consentHint')) + '</p>' +
    (students.length ? '<div class="no-print" style="overflow-x:auto"><table><thead><tr><th>' + esc(t('nickname')) + '</th><th>' + esc(t('consent')) + '</th><th>' +
      esc(t('published')) + '</th><th>' + esc(t('helpAsked')) + '</th><th>' + esc(t('newPassword')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<p class="muted no-print">' + esc(t('noStudents')) + '</p>');
}

export function mount(root, ctx) {
  const { t, backend, user } = ctx;
  const profile = root.querySelector('#profile');
  if (profile) return onSubmit(profile, t, async values => { await backend.staffJoin(values); await ctx.signedIn(); ctx.refresh(); });
  if (!user || user.role === 'student') return mountTeacherForms(root, ctx);
  const form = root.querySelector('#newclass');
  if (form) onSubmit(form, t, async values => { const cls = await backend.createClass(values); ctx.go('#/teacher/class/' + cls.id); });
  root.querySelectorAll('[data-face-work] [data-face]').forEach(b => b.addEventListener('click', async () => {
    const card = b.closest('[data-face-work]');
    try { await backend.faceDecide(card.dataset.faceWork, b.dataset.face === '1'); ctx.refresh(); }
    catch (error) { card.querySelector('[data-error]').innerHTML = notice(errorText(t, error), 'error'); }
  }));
  if (ctx.view !== 'class') return;
  const classId = ctx.params[0];
  const fail = error => { root.querySelector('[data-confirm]').innerHTML = notice(errorText(t, error), 'error'); };
  root.querySelector('.actions')?.addEventListener('click', async event => {
    const act = event.target.closest('[data-act]')?.dataset.act;
    try {
      if (act === 'print') window.print();
      if (act === 'code') { await backend.newCode(classId); ctx.refresh(); }
      if (act === 'join') { await backend.setJoin(classId, event.target.dataset.open === '1'); ctx.refresh(); }
      if (act === 'close') {
        root.querySelector('[data-confirm]').innerHTML = notice(t('closeClassConfirm')) +
          '<div class="actions"><button class="button danger" data-yes>' + esc(t('confirm')) + '</button><button class="button secondary" data-no>' + esc(t('cancel')) + '</button></div>';
      }
    } catch (error) { fail(error); }
  });
  root.querySelector('[data-confirm]').addEventListener('click', async event => {
    if (event.target.closest('[data-no]')) event.currentTarget.innerHTML = '';
    if (event.target.closest('[data-yes]')) { try { await backend.closeClass(classId); ctx.go('#/teacher'); } catch (error) { fail(error); } }
  });
  root.querySelectorAll('[data-consent]').forEach(box => box.addEventListener('change', async () => {
    try { await backend.setConsent(classId, box.closest('tr').dataset.student, box.checked); } catch (error) { box.checked = !box.checked; fail(error); }
  }));
  root.querySelectorAll('[data-password]').forEach(f => onSubmit(f, t, async values => {
    await backend.resetPassword(classId, f.closest('tr').dataset.student, values.password);
    f.reset();
    f.querySelector('[data-error]').innerHTML = notice(t('passwordSet'), 'ok');
  }));
}
