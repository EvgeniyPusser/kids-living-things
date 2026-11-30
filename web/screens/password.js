// A student chooses a password: forced after a teacher reset, or by choice from "My inventions".
import { esc, password, wirePasswords, onSubmit, errorBox, notice } from '../ui.js';

export function render({ t, user }) {
  if (user?.role !== 'student') { location.hash = '#/'; return ''; }
  return '<h1>' + esc(t('choosePassword')) + '</h1>' + (user.mustChange ? notice(t('mustChangeNote')) : '') +
    '<form class="card stack" id="pw">' + (user.mustChange ? '' : password('current', t('currentPassword'), t)) +
    password('password', t('newPassword'), t, 'new-password').replace('</label>', '<span class="hint">' + esc(t('passwordKidHint')) + '</span></label>') +
    errorBox + '<button class="button" type="submit">' + esc(t('saveDraft')) + '</button></form>';
}

export function mount(root, ctx) {
  wirePasswords(root);
  onSubmit(root.querySelector('#pw'), ctx.t, async values => {
    await ctx.backend.changePassword(values);
    await ctx.signedIn();
    ctx.setFlash(ctx.t('passwordChanged'));
    ctx.go('#/mine');
  });
}
