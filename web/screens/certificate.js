// The inventor certificate: one printable page (Save as PDF from the browser's print window).
import { esc, date, notice } from '../ui.js';

export async function render({ t, backend, params, lang }) {
  const c = await backend.verify(params[0]);
  if (c.state === 'removed') return notice(t('certificateRemoved'));
  if (c.state === 'private') return notice(t('certificatePrivate'));
  const link = location.origin + location.pathname + '#/verify/' + c.number;
  return '<div class="actions no-print"><button class="button" data-print>🖨 ' + esc(t('printSave')) + '</button></div>' +
    '<article class="certificate"><img src="./assets/icon.svg" alt="" style="inline-size:64px;margin-inline:auto">' +
    '<div class="title">' + esc(t('certificateTitle')) + '</div>' +
    '<p>' + esc(t('certifiesThat')) + '</p>' +
    (c.nickname ? '<p style="font-size:1.4rem"><strong dir="auto">' + esc(c.nickname) + '</strong> · <span dir="auto">' + esc(c.school) + '</span></p>' : '') +
    '<p>' + esc(t('inventedThe')) + '</p><div class="work" dir="auto">' + esc(c.title) + '</div>' +
    '<dl><dt>' + esc(t('certificateNumber')) + '</dt><dd class="mono">' + esc(c.number) + '</dd>' +
    '<dt>' + esc(t('recordedAt')) + '</dt><dd>' + esc(date(c.savedAt, lang)) + '</dd>' +
    '<dt>' + esc(t('fingerprint')) + '</dt><dd class="mono small">' + esc(c.fingerprint) + '</dd>' +
    '<dt>' + esc(t('checkAt')) + '</dt><dd class="mono small">' + esc(link) + '</dd></dl>' +
    '<p class="disclaimer">' + esc(t('notAPatent')) + '</p><p class="disclaimer">' + esc(t('fingerprintExplained')) + '</p></article>';
}

export function mount(root) {
  root.querySelector('[data-print]')?.addEventListener('click', () => window.print());
}
