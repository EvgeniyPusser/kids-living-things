// Small helpers shared by the screens.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => entities[c]);

// Text typed by people may mix Hebrew and English: let the browser pick its direction.
export const userText = (value, tag = 'span') => '<' + tag + ' dir="auto">' + esc(value) + '</' + tag + '>';

// Someone else is still signed in on this computer: say so above the sign-in form; signing in replaces them.
export const otherUser = (user, t) => user ? notice(t('signedInAs') + ' ' + (user.nickname || user.name) + '. ' + t('signInReplaces')) : '';

export const formData = form => Object.fromEntries(new FormData(form).entries());

export function date(iso, lang) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB',
    { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// A password field with a "show password" switch under it.
export function password(name, label, t, autocomplete = 'current-password') {
  return '<label>' + esc(label) + '<input type="password" name="' + name + '" required autocomplete="' + autocomplete + '" dir="ltr">' +
    '<span class="check small"><input type="checkbox" data-show-password> ' + esc(t('showPassword')) + '</span></label>';
}

export function wirePasswords(root) {
  root.querySelectorAll('[data-show-password]').forEach(box => box.addEventListener('change', () => {
    const input = box.closest('label').querySelector('input[type=password], input[data-was-password]');
    input.type = box.checked ? 'text' : 'password';
    input.dataset.wasPassword = '1';
  }));
}

export function errorText(t, error) {
  try { return t(error.message); } catch { return t('error'); }
}

// Wires a form: on submit, runs action(values); shows a translated error above the button on failure.
export function onSubmit(form, t, action) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    const box = form.querySelector('[data-error]');
    box.innerHTML = '';
    button.disabled = true;
    try { await action(formData(form)); } catch (error) { box.innerHTML = notice(errorText(t, error), 'error'); } finally { button.disabled = false; }
  });
}
export const errorBox = '<div data-error aria-live="polite"></div>';

export const notice =(text, kind = '') => text ? '<div class="notice ' + kind + '" role="status">' + esc(text) + '</div>' : '';
