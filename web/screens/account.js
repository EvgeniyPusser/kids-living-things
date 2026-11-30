// The adult's account (teacher or admin): change password, change email, remove the kids profile.
//   #/account        signed in as a teacher or the admin
//   #/new-password   opened from the password-reset letter (signed in by the link, no current password)
import { esc, password, wirePasswords, onSubmit, errorBox, notice } from '../ui.js';

const hint = t => '<span class="hint">' + esc(t('passwordTeacherHint')) + '</span></label>';

export async function render(ctx) {
  const { t, user, backend, view } = ctx;
  if (view === 'reset') {
    if (!(await backend.staffEmail?.())) return '<h1>' + esc(t('newPassword')) + '</h1>' + notice(t('resetLinkOld'), 'error') +
      '<div class="actions"><a class="button" href="#/forgot">' + esc(t('sendLink')) + '</a></div>';
    return '<h1>' + esc(t('newPassword')) + '</h1><form class="card stack" id="newpw">' +
      password('password', t('newPassword'), t, 'new-password').replace('</label>', hint(t)) + errorBox +
      '<button class="button" type="submit">' + esc(t('saveProfile')) + '</button></form>';
  }
  if (!user || user.role === 'student') { location.hash = user ? '#/mine' : '#/teacher'; return ''; }
  const email = await backend.staffEmail?.();
  return '<h1>' + esc(t('myAccount')) + '</h1>' +
    '<p>' + esc(user.name) + ' · ' + esc(user.school) + (email ? ' · <span dir="ltr">' + esc(email) + '</span>' : '') + '</p>' +
    '<div class="two"><form class="card stack" id="pw"><h2>' + esc(t('changePassword')) + '</h2>' +
    password('current', t('currentPassword'), t) + password('password', t('newPassword'), t, 'new-password').replace('</label>', hint(t)) +
    errorBox + '<button class="button" type="submit">' + esc(t('changePassword')) + '</button></form>' +
    '<form class="card stack" id="mail"><h2>' + esc(t('changeEmail')) + '</h2>' +
    '<label>' + esc(t('newEmail')) + '<input type="email" name="email" required autocomplete="email" dir="ltr"></label>' +
    password('current', t('currentPassword'), t) + errorBox +
    '<button class="button" type="submit">' + esc(t('changeEmail')) + '</button></form></div>' +
    '<div class="card stack" style="margin-block-start:24px"><h2>' + esc(t('deleteAccount')) + '</h2><p class="small">' + esc(t('deleteStaffText')) + '</p>' +
    '<div data-delete-msg></div><div class="actions"><button class="button secondary" data-delete>' + esc(t('deleteAccountBtn')) + '</button></div></div>';
}

export function mount(root, ctx) {
  const { t, backend } = ctx;
  wirePasswords(root);
  const done = (form, text) => { form.reset(); form.querySelector('[data-error]').innerHTML = notice(text); };
  const newpw = root.querySelector('#newpw');
  if (newpw) onSubmit(newpw, t, async values => { await backend.staffPassword({ password: values.password }); await ctx.signedIn(); ctx.setFlash(t('passwordChanged')); ctx.go('#/teacher'); });
  const pw = root.querySelector('#pw');
  if (pw) onSubmit(pw, t, async values => { await backend.staffPassword(values); done(pw, t('passwordChanged')); });
  const mail = root.querySelector('#mail');
  if (mail) onSubmit(mail, t, async values => { await backend.changeEmail(values); done(mail, t('emailChangeSent')); });
  const del = root.querySelector('[data-delete]');
  del?.addEventListener('click', async () => {
    if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = t('deleteAccountSure'); return; }
    try { await backend.deleteAccount(); await ctx.signedIn(); ctx.go('#/'); }
    catch (error) { root.querySelector('[data-delete-msg]').innerHTML = notice(t(error.message === 'hasClasses' ? 'hasClasses' : 'error'), 'error'); }
  });
}
