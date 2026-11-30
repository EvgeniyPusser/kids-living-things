// Student sign-in (join with a code the first time, then class name + nickname + password)
// and the teacher sign-in / sign-up forms used by teacher.js.
import { esc, password, wirePasswords, onSubmit, errorBox, otherUser, notice } from '../ui.js';

export function render({ t, user }) {
  if (user?.role === 'student') { location.hash = '#/mine'; return ''; }
  return '<h1>' + esc(t('studentTitle')) + '</h1>' + otherUser(user, t) + '<div class="two">' +
    '<form class="card stack" id="join"><h2>' + esc(t('firstTime')) + '</h2>' +
    '<label>' + esc(t('joinCode')) + '<span class="hint">' + esc(t('joinCodeHint')) + '</span>' +
    '<input type="text" name="joinCode" required maxlength="6" autocomplete="off" autocapitalize="characters" dir="ltr" class="mono"></label>' +
    '<label>' + esc(t('nickname')) + '<span class="hint">' + esc(t('nicknameHint')) + '</span>' +
    '<input type="text" name="nickname" required minlength="2" maxlength="24" autocomplete="off" dir="auto"></label>' +
    password('password', t('password'), t, 'new-password').replace('</label>', '<span class="hint">' + esc(t('passwordKidHint')) + '</span></label>') +
    errorBox + '<button class="button sun" type="submit">' + esc(t('join')) + '</button></form>' +
    '<form class="card stack" id="login"><h2>' + esc(t('haveAccount')) + '</h2>' +
    '<label>' + esc(t('loginName')) + '<span class="hint">' + esc(t('loginNameHint')) + '</span>' +
    '<input type="text" name="loginName" required maxlength="5" autocomplete="username" dir="ltr" class="mono"></label>' +
    '<label>' + esc(t('nickname')) + '<input type="text" name="nickname" required autocomplete="off" dir="auto"></label>' +
    password('password', t('password'), t) +
    errorBox + '<button class="button" type="submit">' + esc(t('enter')) + '</button>' +
    '<p class="muted small">' + esc(t('forgotKid')) + '</p></form></div>';
}

export function mount(root, ctx) {
  if (!root.querySelector('#join')) return;
  wirePasswords(root);
  const done = async () => { await ctx.signedIn(); ctx.go('#/mine'); };
  onSubmit(root.querySelector('#join'), ctx.t, async values => { await signOutOther(ctx); await ctx.backend.studentJoin(values); await done(); });
  onSubmit(root.querySelector('#login'), ctx.t, async values => { await signOutOther(ctx); await ctx.backend.studentLogin(values); await done(); });
}

// Signing in as someone new first ends the old session, so it does not linger on the server.
export async function signOutOther(ctx) {
  if (ctx.user) try { await ctx.backend.logout(); } catch { /* the new sign-in replaces the cookie anyway */ }
}

export function teacherForms(t, user) {
  return '<h1>' + esc(t('teacherTitle')) + '</h1>' + otherUser(user, t) + '<p>' + esc(t('teacherIntro')) + '</p><div class="two">' +
    '<form class="card stack" id="tlogin"><h2>' + esc(t('signInTitle')) + '</h2>' +
    '<label>' + esc(t('email')) + '<input type="email" name="email" required autocomplete="username" dir="ltr"></label>' +
    password('password', t('password'), t) + errorBox +
    '<button class="button" type="submit">' + esc(t('enter')) + '</button>' +
    '<p class="small"><a href="#/forgot">' + esc(t('forgotPassword')) + '</a></p></form>' +
    '<form class="card stack" id="tregister"><h2>' + esc(t('registerTitle')) + '</h2>' +
    ['name', 'school', 'city'].map(f => '<label>' + esc(t(f)) + '<input type="text" name="' + f + '" required maxlength="120" dir="auto"></label>').join('') +
    '<label>' + esc(t('email')) + '<input type="email" name="email" required autocomplete="username" dir="ltr"></label>' +
    password('password', t('password'), t, 'new-password').replace('</label>', '<span class="hint">' + esc(t('passwordTeacherHint')) + '</span></label>') +
    errorBox + '<button class="button sun" type="submit">' + esc(t('register')) + '</button></form></div>';
}

export function mountTeacherForms(root, ctx) {
  wirePasswords(root);
  const done = async () => { await ctx.signedIn(); ctx.refresh(); };
  onSubmit(root.querySelector('#tlogin'), ctx.t, async values => { await signOutOther(ctx); await ctx.backend.teacherLogin(values); await done(); });
  onSubmit(root.querySelector('#tregister'), ctx.t, async values => {
    await signOutOther(ctx);
    const result = await ctx.backend.teacherRegister(values);
    // Online the account opens only after the link in the confirmation letter.
    if (result.confirm) { root.querySelector('#tregister').outerHTML = confirmCard(ctx.t, values.email); wireResend(root, ctx); return; }
    await done();
  });
}

export function confirmCard(t, email) {
  return '<div class="card stack" id="tregister"><h2>' + esc(t('checkEmailTitle')) + '</h2>' +
    '<p>' + esc(t('checkEmailText')) + ' <strong dir="ltr">' + esc(email) + '</strong></p>' +
    '<p class="muted small">' + esc(t('checkEmailSpam')) + '</p>' +
    '<form class="stack" id="resend"><input type="hidden" name="email" value="' + esc(email) + '">' + errorBox +
    '<button class="button secondary" type="submit">' + esc(t('resendConfirmation')) + '</button></form></div>';
}

function wireResend(root, ctx) {
  const form = root.querySelector('#resend');
  onSubmit(form, ctx.t, async values => { await ctx.backend.resendConfirmation(values); form.querySelector('[data-error]').innerHTML = notice(ctx.t('letterSent')); });
}
