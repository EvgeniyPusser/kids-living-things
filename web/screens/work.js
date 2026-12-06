// One invention: open part for everyone signed in; the author also sees the closed part and controls.
// Lineage up ("grew from") and down ("ideas that grew from it"), public reviews, complaints.
import { howFields } from '../../shared/model.js';
import { esc, userText, date, notice, errorText } from '../ui.js';
import { pictureAttrs } from '../cards.js';

const reasons = ['rude', 'personal', 'copied', 'other'];

function node(t, n, me) {
  if (n.state) return '<span class="node gone">' + esc(t(n.state === 'deleted' ? 'deletedWork' : 'hiddenWork')) + '</span>';
  return '<a class="node' + (me ? ' me' : '') + '" href="#/work/' + esc(n.id) + '"><span dir="auto">' + esc(n.title) + '</span> · <span dir="auto">' + esc(n.nickname) + '</span></a>';
}

function reportForm(t, attrs) {
  return '<details class="small"><summary class="muted">⚑ ' + esc(t('report')) + '</summary><form class="stack" data-report ' + attrs + ' style="margin-block:8px">' +
    '<select name="reason">' + reasons.map(r => '<option value="' + r + '">' + esc(t('reason_' + r)) + '</option>').join('') + '</select>' +
    '<input type="text" name="note" maxlength="500" placeholder="' + esc(t('reportNote')) + '" dir="auto">' +
    '<button class="button secondary" type="submit">' + esc(t('send')) + '</button><div data-error></div></form></details>';
}

export async function render({ t, user, backend, params, lang }) {
  if (!user) { location.hash = '#/student'; return ''; }
  const id = params[0];
  const data = await backend.work(id);
  const [lineage, reviews] = await Promise.all([backend.lineage(id), data.status === 'published' || data.help ? backend.reviews(id) : []]);
  const w = data.work;
  const canReview = data.status === 'published' || (data.help && user.role === 'teacher');
  const me = { id: data.id, title: w.title, nickname: data.author.nickname };
  const closed = data.mine ? '<section class="part closed"><div class="tag">🔒 ' + esc(t('onlyYouSee')) + '</div>' +
    Object.entries(w.closed.how).map(([p, a]) => '<h3>' + esc(t('prop_' + p)) + '</h3>' +
      howFields.map(f => a[f] ? '<p><strong>' + esc(t('how_' + f)) + ':</strong> ' + userText(a[f]) + '</p>' : '').join('')).join('') +
    (w.closed.details ? '<h3>' + esc(t('details')) + '</h3>' + userText(w.closed.details, 'p') : '') + '</section>' : '';
  const owner = data.mine ? '<div class="actions">' +
    '<a class="button" href="#/edit/' + esc(id) + '">' + esc(t('edit')) + '</a>' +
    (data.status === 'published' ? '<button class="button secondary" data-act="unpublish">' + esc(t('unpublish')) + '</button>'
      : '<button class="button sun" data-act="publish"' + (data.consent ? '' : ' disabled') + '>' + esc(t('publish')) + '</button>') +
    '<a class="button secondary" href="#/certificate/' + esc(data.certificate) + '">📜 ' + esc(t('certificate')) + '</a>' +
    '<button class="button danger" data-act="delete">' + esc(t('deleteWork')) + '</button></div>' +
    (data.consent ? '' : notice(t('consentMissing'))) + (data.hidden ? notice(t('hiddenByAdmin'), 'error') : '') +
    '<details><summary class="muted small">' + esc(t('versions')) + ' (' + data.versions.length + ')</summary><table class="small"><tbody>' +
    data.versions.map(v => '<tr><td class="mono">' + esc(v.certificate) + '</td><td>' + esc(date(v.savedAt, lang)) + '</td><td class="mono">' + esc(v.fingerprint.slice(0, 16)) + '…</td></tr>').join('') +
    '</tbody></table></details>' : '';
  return '<div data-msg></div><div class="two"><div>' +
    (w.picture ? '<img class="picture-preview" style="inline-size:100%" alt="" ' + pictureAttrs(id, w.picture.slice(0, 12)) + '>' : '<div class="card" style="font-size:4rem;text-align:center">💡</div>') +
    (data.pictureState ? notice(t('pictureState_' + data.pictureState), data.pictureState === 'rejected' ? 'error' : '') : '') +
    (data.pictureState && !data.mine && user.role !== 'student' ? '<div class="actions"><button class="button" data-face="1">' + esc(t('faceApprove')) + '</button>' +
      '<button class="button secondary" data-face="0">' + esc(t('faceReject')) + '</button></div>' : '') +
    '</div><div><h1 dir="auto">' + esc(w.title) + '</h1>' +
    '<p class="muted"><span dir="auto">' + esc(data.author.nickname) + '</span> · <span dir="auto">' + esc(data.author.school) + '</span> · ' + esc(date(data.updated, lang)) + '</p>' +
    (w.idea ? '<p style="font-size:1.15rem" dir="auto">' + esc(w.idea) + '</p>' : '') +
    '<div class="chips">' + (w.area ? '<span class="chip sun">' + esc(t('area_' + w.area)) + '</span>' : '') + w.properties.map(p => '<span class="chip">' + esc(t('prop_' + p)) + '</span>').join('') + '</div>' +
    (data.status !== 'published' && !data.mine ? notice(t('helpDraftNote')) : '') +
    (user.role === 'student' && data.status === 'published' ? '<div class="actions"><a class="button sun" href="#/new/from/' + esc(id) + '">🌱 ' + esc(t('growFrom')) + '</a></div>' : '') +
    owner + '</div></div>' + closed +
    '<h2>' + esc(t('lineage')) + '</h2><div class="tree">' +
    (lineage.parents.length ? '<div class="row"><span class="muted small">' + esc(t('grewFrom')) + '</span>' + lineage.parents.map(n => node(t, n)).join('') + '</div>' : '') +
    '<div class="row">' + node(t, me, true) + '</div>' +
    (lineage.children.length ? '<div class="row"><span class="muted small">' + esc(t('grewInto')) + '</span>' + lineage.children.map(n => node(t, n)).join('') + '</div>'
      : '<p class="muted small">' + esc(t('noChildrenYet')) + '</p>') + '</div>' +
    (canReview || reviews.length ? '<h2>' + esc(t('reviews')) + '</h2>' + reviews.map(r => '<div class="review"><span class="who" dir="auto">' + esc(r.author) + '</span>' +
      (r.role === 'teacher' ? ' <span class="chip">' + esc(t('teacherWord')) + '</span>' : '') + ' <span class="muted small">' + esc(date(r.created, lang)) + '</span>' +
      userText(r.text, 'p') + (r.mine || user.role === 'admin' ? '<button class="button link small" data-delete-review="' + esc(r.id) + '">' + esc(t('delete')) + '</button>' : '') +
      (r.mine ? '' : reportForm(t, 'data-review="' + esc(r.id) + '"')) + '</div>').join('') +
      (canReview ? '<form class="stack" id="review"><label>' + esc(t('writeReview')) + '<span class="hint">' + esc(t('reviewHint')) + '</span>' +
        '<textarea name="text" maxlength="1000" required dir="auto"></textarea></label><div data-error></div><button class="button" type="submit">' + esc(t('send')) + '</button></form>' : '') : '') +
    (data.mine ? '' : '<div style="margin-block-start:24px">' + reportForm(t, 'data-work="' + esc(id) + '"') + '</div>');
}

export function mount(root, ctx) {
  const { t, backend, params } = ctx;
  const id = params[0];
  const msg = root.querySelector('[data-msg]');
  const fail = e => { msg.innerHTML = notice(errorText(t, e), 'error'); window.scrollTo(0, 0); };
  root.querySelectorAll('[data-face]').forEach(b => b.addEventListener('click', async () => {
    try { await backend.faceDecide(id, b.dataset.face === '1'); ctx.refresh(); } catch (e) { fail(e); }
  }));
  root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', async () => {
    try {
      if (b.dataset.act === 'publish') { await backend.publish(id); ctx.setFlash(t('publishedNow')); }
      if (b.dataset.act === 'unpublish') await backend.unpublish(id);
      if (b.dataset.act === 'delete') {
        if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t('deleteWorkSure'); return; }
        await backend.deleteWork(id);
        ctx.go('#/mine');
        return;
      }
      ctx.refresh();
    } catch (e) { fail(e); }
  }));
  root.querySelector('#review')?.addEventListener('submit', async event => {
    event.preventDefault();
    try { await backend.addReview(id, event.target.elements.text.value); ctx.refresh(); } catch (e) { event.target.querySelector('[data-error]').innerHTML = notice(errorText(t, e), 'error'); }
  });
  root.querySelectorAll('[data-delete-review]').forEach(b => b.addEventListener('click', async () => {
    try { await backend.deleteReview(b.dataset.deleteReview); ctx.refresh(); } catch (e) { fail(e); }
  }));
  root.querySelectorAll('[data-report]').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = { reason: form.elements.reason.value, note: form.elements.note.value };
    if (form.dataset.review) values.review = form.dataset.review; else values.work = form.dataset.work;
    try { await backend.report(values); form.innerHTML = notice(t('reportThanks'), 'ok'); } catch (e) { form.querySelector('[data-error]').innerHTML = notice(errorText(t, e), 'error'); }
  }));
}
