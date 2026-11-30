// A teacher or the admin forgot the password: a letter with a link to choose a new one (online only).
// Children have no email: their teacher gives them a temporary password.
import { esc, onSubmit, errorBox, notice } from '../ui.js';

export function render({ t }) {
  return '<p><a href="#/teacher"><span class="back"></span>' + esc(t('teacherTitle')) + '</a></p>' +
    '<h1>' + esc(t('forgotTitle')) + '</h1><p>' + esc(t('forgotHint')) + '</p>' +
    '<form class="card stack" id="forgot"><label>' + esc(t('email')) + '<input type="email" name="email" required autocomplete="username" dir="ltr"></label>' +
    errorBox + '<button class="button" type="submit">' + esc(t('sendLink')) + '</button></form>' +
    '<p class="muted small">' + esc(t('forgotKid')) + '</p>';
}

export function mount(root, { t, backend }) {
  const form = root.querySelector('#forgot');
  onSubmit(form, t, async values => {
    await backend.forgotPassword(values);
    form.outerHTML = notice(t('resetSent') + ' ' + values.email);
  });
}
