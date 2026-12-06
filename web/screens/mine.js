// A student's room: my inventions, news (reviews, help answers), consent status, account deletion.
import { esc, userText, date, notice, errorText } from '../ui.js';
import { workCard } from '../cards.js';

export async function render({ t, user, backend, lang }) {
  if (user?.role !== 'student') { location.hash = user ? '#/' : '#/student'; return ''; }
  const [works, news] = await Promise.all([backend.myWorks(), backend.notifications()]);
  const unread = news.filter(n => !n.read);
  return '<h1>' + esc(t('myWorks')) + '</h1>' +
    '<p class="muted"><span dir="auto">' + esc(user.nickname) + '</span> · <span dir="auto">' + esc(user.className) + '</span> · <span dir="auto">' + esc(user.school) + '</span></p>' +
    (user.consent ? '' : notice(t('consentMissing'))) +
    '<div class="actions"><a class="button sun" href="#/new">+ ' + esc(t('newInvention')) + '</a><a class="button secondary" href="#/gallery">' + esc(t('gallery')) + '</a></div>' +
    (unread.length ? '<section class="card" data-news><h2 style="margin-block-start:0">' + esc(t('news')) + '</h2>' +
      unread.map(n => n.kind === 'passwordReset' ? '<p>🔑 ' + esc(t('newsPasswordReset')) + ' <span class="muted small">' + esc(date(n.created, lang)) + '</span></p>' :
        '<p>' + (n.kind === 'help' ? '🙋 ' : '💬 ') + esc(t(n.kind === 'help' ? 'newsHelp' : 'newsReview')) + ' <a href="#/work/' + esc(n.work) + '" dir="auto">' +
        esc(n.workTitle ?? '') + '</a>' + (n.text ? ': ' + userText(n.text, 'q') : '') + ' <span class="muted small">' + esc(date(n.created, lang)) + '</span></p>').join('') +
      '<button class="button link" data-read>' + esc(t('markRead')) + '</button></section>' : '') +
    (works.length ? '<div class="grid" style="margin-block-start:16px">' + works.map(w => workCard(t, w, {
      extra: '<div class="chips"><span class="chip ' + (w.status === 'published' ? '' : 'sun') + '">' + esc(t(w.status === 'published' ? 'statusPublished' : 'statusDraft')) + '</span>' +
        (w.hidden ? '<span class="chip coral">' + esc(t('hiddenWord')) + '</span>' : '') +
        (w.pictureState === 'face' ? '<span class="chip sun">🧑‍🏫 ' + esc(t('faceChip')) + '</span>' : '') +
        (w.pictureState === 'rejected' ? '<span class="chip coral">' + esc(t('faceRejectedChip')) + '</span>' : '') + (w.help ? '<span class="chip sun">🙋</span>' : '') +
        '<span class="chip mono">' + esc(w.certificate) + '</span></div>'
    })).join('') + '</div>' : '<p class="muted" style="margin-block:24px">' + esc(t('noWorksYet')) + '</p>') +
    '<p style="margin-block-start:40px"><a href="#/password">' + esc(t('choosePassword')) + '</a></p><details><summary class="muted">' + esc(t('deleteAccount')) + '</summary><div class="card stack" style="margin-block-start:10px">' +
    '<p>' + esc(t('deleteAccountText')) + '</p><button class="button danger" data-delete-account>' + esc(t('deleteAccountBtn')) + '</button><div data-msg></div></div></details>';
}

export function mount(root, ctx) {
  root.querySelector('[data-read]')?.addEventListener('click', async () => { await ctx.backend.readNotifications(); await ctx.signedIn(); ctx.refresh(); });
  root.querySelector('[data-delete-account]')?.addEventListener('click', async event => {
    const button = event.target;
    if (!button.dataset.sure) { button.dataset.sure = '1'; button.textContent = ctx.t('deleteAccountSure'); return; }
    try { await ctx.backend.deleteAccount(); await ctx.signedIn(); ctx.go('#/'); } catch (e) { root.querySelector('[data-msg]').innerHTML = notice(errorText(ctx.t, e), 'error'); }
  });
}
