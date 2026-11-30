// Public certificate check: anyone can confirm that an invention with this fingerprint was recorded on this date.
import { esc, date, notice, errorText } from '../ui.js';

export async function render({ t, backend, params, lang }) {
  let result = '';
  if (params[0]) {
    try {
      const c = await backend.verify(params[0]);
      result = '<section class="card stack" style="max-inline-size:none" data-result>' +
        (c.state === 'removed' ? notice(t('certificateRemoved')) : c.state === 'private' ? notice(t('certificatePrivate')) : notice(t('certificateValid'), 'ok') + '<h2 dir="auto" style="margin:0">' + esc(c.title) + '</h2>') +
        (c.nickname ? '<p><span dir="auto">' + esc(c.nickname) + '</span> · <span dir="auto">' + esc(c.school) + '</span></p>' : '') +
        '<p>' + esc(t('recordedAt')) + ': ' + esc(date(c.savedAt, lang)) + '</p>' +
        '<p>' + esc(t('fingerprint')) + ':<br><span class="mono small" data-fp>' + esc(c.fingerprint) + '</span></p>' +
        '<label>' + esc(t('compareFingerprint')) + '<input type="text" name="compare" dir="ltr" class="mono" autocomplete="off"></label><div data-compare></div></section>';
    } catch (error) {
      result = notice(error.message === 'missing' ? t('certificateUnknown') : errorText(t, error), 'error');
    }
  }
  return '<h1>' + esc(t('verify')) + '</h1><p class="muted">' + esc(t('verifyIntro')) + '</p>' +
    '<form class="actions" id="verify"><input type="text" name="number" required placeholder="FI-000123" value="' + esc(params[0] || '') + '" dir="ltr" class="mono" style="inline-size:220px">' +
    '<button class="button" type="submit">' + esc(t('check')) + '</button></form>' + result;
}

export function mount(root) {
  root.querySelector('#verify').addEventListener('submit', event => {
    event.preventDefault();
    location.hash = '#/verify/' + encodeURIComponent(event.target.elements.number.value.trim().toUpperCase());
  });
  const input = root.querySelector('[name=compare]');
  input?.addEventListener('input', () => {
    const value = input.value.trim().toLowerCase();
    const same = value === root.querySelector('[data-fp]').textContent;
    root.querySelector('[data-compare]').innerHTML = value ? '<div class="notice ' + (same ? 'ok' : 'error') + '">' + (same ? '✓' : '✗') + '</div>' : '';
  });
}
