// Admin room (Zhenya): approve teachers, handle complaints, download the research export.
import { esc, userText, date, notice, errorText, password, wirePasswords, onSubmit, errorBox } from '../ui.js';

export async function render({ t, user, backend, lang }) {
  if (!user) {
    return '<h1>' + esc(t('adminLogin')) + '</h1><form class="card stack" id="alogin">' +
      '<label>' + esc(t('email')) + '<input type="email" name="email" required autocomplete="username" dir="ltr"></label>' +
      password('password', t('password'), t) + errorBox + '<button class="button" type="submit">' + esc(t('enter')) + '</button></form>';
  }
  if (user.role !== 'admin') return '<h1>' + esc(t('adminLogin')) + '</h1>' + notice(t('signedInAs') + ' ' + (user.nickname || user.name) + '. ' + t('signOutFirst')) + '<div class="actions"><button class="button" data-logout>' + esc(t('signOut')) + '</button></div>';
  const [teachers, reports] = await Promise.all([backend.adminTeachers('pending'), backend.adminReports()]);
  const teacherRows = teachers.map(x => '<tr><td>' + userText(x.name) + '</td><td class="mono">' + esc(x.email) + '</td><td>' + userText(x.school) +
    '</td><td>' + userText(x.city) + '</td><td>' + esc(date(x.created, lang)) + '</td><td><button class="button" data-approve="' + esc(x.id) + '">' + esc(t('approve')) + '</button></td></tr>').join('');
  const reportRows = reports.map(r => '<div class="card" style="margin-block:10px" data-report="' + esc(r.id) + '">' +
    '<p><span class="chip coral">' + esc(t('reason_' + r.reason)) + '</span> ' + esc(date(r.created, lang)) + '</p>' +
    (r.note ? '<p>' + userText(r.note) + '</p>' : '') +
    (r.work ? '<p>' + esc(t('workWord')) + ': <a href="#/work/' + esc(r.work.id) + '" dir="auto">' + esc(r.work.title ?? '—') + '</a>' + (r.work.hidden ? ' <span class="chip">' + esc(t('hiddenWord')) + '</span>' : '') + '</p>' : '') +
    (r.review ? '<blockquote dir="auto">' + esc(r.review.text) + '</blockquote>' : '') +
    '<div class="actions">' +
    (r.review ? '<button class="button danger" data-hide-review="' + esc(r.review.id) + '">' + esc(t('hideReview')) + '</button>'
      : r.work ? '<button class="button danger" data-hide-work="' + esc(r.work.id) + '">' + esc(t('hideWork')) + '</button>' : '') +
    '<button class="button secondary" data-resolve="' + esc(r.id) + '">' + esc(t('dismiss')) + '</button></div></div>').join('');
  return '<h1>' + esc(t('admin')) + '</h1><div data-msg></div>' +
    '<h2>' + esc(t('pendingTeachers')) + '</h2>' + (teachers.length ? '<div style="overflow-x:auto"><table><tbody>' + teacherRows + '</tbody></table></div>' : '<p class="muted">' + esc(t('nothingWaiting')) + '</p>') +
    '<h2>' + esc(t('complaints')) + '</h2>' + (reports.length ? reportRows : '<p class="muted">' + esc(t('nothingWaiting')) + '</p>') +
    '<h2>' + esc(t('research')) + '</h2><p class="muted">' + esc(t('exportHint')) + '</p><button class="button secondary" data-export>' + esc(t('exportBtn')) + '</button>';
}

export function mount(root, ctx) {
  const { t, backend, refresh } = ctx;
  const login = root.querySelector('#alogin');
  if (login) {
    wirePasswords(root);
    onSubmit(login, t, async values => { await backend.teacherLogin(values); await ctx.signedIn(); refresh(); });
    return;
  }
  root.addEventListener('click', async event => {
    const el = event.target.closest('button');
    if (!el) return;
    try {
      if (el.dataset.approve) await backend.approveTeacher(el.dataset.approve);
      else if (el.dataset.hideWork) await backend.hideWork(el.dataset.hideWork, true);
      else if (el.dataset.hideReview) await backend.hideReview(el.dataset.hideReview, true);
      else if (el.dataset.resolve) await backend.resolveReport(el.dataset.resolve);
      else if ('export' in el.dataset) {
        const data = await backend.exportData();
        const link = Object.assign(document.createElement('a'), {
          href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
          download: 'kids-export-' + new Date().toISOString().slice(0, 10) + '.json'
        });
        link.click();
        URL.revokeObjectURL(link.href);
        return;
      } else return;
      refresh();
    } catch (error) { root.querySelector('[data-msg]').innerHTML = notice(errorText(t, error), 'error'); }
  });
}
