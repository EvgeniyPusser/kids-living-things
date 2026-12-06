// The invention wizard: five short steps instead of a long form. Saves a draft on every step change.
// The state lives in this module, so switching language (which re-renders) keeps what the child typed.
import { pictureAttrs } from '../cards.js';
import { hasFace } from '../face.js';
import { emptyWork, areas, properties, howFields, limits } from '../../shared/model.js';
import { steps, analogues, samples } from '../../shared/help.js';
import { esc, userText, notice, errorText } from '../ui.js';
import { worlds } from '../../shared/world.js';
import { compressImage } from '../image.js';

let state = null;

async function load(ctx) {
  const key = location.hash.split('?')[0];
  if (state?.key === key && !ctx.navigated) return state;
  const fresh = { key, step: 0, id: null, version: null, work: emptyWork(), status: 'draft', consent: ctx.user.consent, sampleOpen: -1 };
  if (ctx.edit) {
    const data = await ctx.backend.work(ctx.params[0]);
    if (!data.mine) throw new Error('forbidden');
    Object.assign(fresh, { id: data.id, version: data.version, work: data.work, status: data.status, consent: data.consent, certificate: data.certificate, help: data.help, pictureState: data.pictureState });
  }
  const query = new URLSearchParams(location.hash.split('?')[1] || '');
  const world = worlds.find(w => w.area === query.get('area'));
  if (!ctx.edit && world) {
    fresh.work.area = world.area;
    const challenge = world.challenges[Number(query.get('challenge'))];
    if (challenge) fresh.challenge = challenge;
  }
  if (ctx.from) {
    const parent = await ctx.backend.work(ctx.params[0]);
    fresh.work.parents = [parent.id];
    fresh.parentTitle = parent.work.title;
  }
  state = fresh;
  return state;
}

const field = (name, label, value, { area = false, max, hint = '' } = {}) => '<label>' + esc(label) + (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') +
  (area ? '<textarea name="' + name + '" maxlength="' + max + '" dir="auto">' + esc(value) + '</textarea>'
    : '<input type="text" name="' + name + '" maxlength="' + max + '" value="' + esc(value) + '" dir="auto">') + '</label>';

const openTag = t => '<div class="tag">👀 ' + esc(t('everyoneSees')) + '</div>';
const closedTag = t => '<div class="tag">🔒 ' + esc(t('onlyYouSee')) + '</div>';

function stepHtml(t, lang, s) {
  const w = s.work;
  const name = steps[s.step];
  let body = '';
  if (name === 'what') {
    body = '<div class="part open">' + openTag(t) +
      field('title', t('inventionName'), w.title, { max: limits.title }) +
      field('idea', t('ideaSentence'), w.idea, { area: true, max: limits.idea }) +
      '<label>' + esc(t('whatIsIt')) + '<select name="area"><option value="">—</option>' +
      areas.map(a => '<option value="' + a + '"' + (w.area === a ? ' selected' : '') + '>' + esc(t('area_' + a)) + '</option>').join('') + '</select></label>' +
      (w.parents.length ? '<p>🌱 ' + esc(t('growsFrom')) + ' ' + (s.parentTitle ? userText(s.parentTitle, 'strong') : w.parents.length) + '</p>' : '') + '</div>';
  }
  if (name === 'property') {
    body = '<div class="part open">' + openTag(t) + '<div class="props">' + properties.map(p => '<label class="prop"><span class="check">' +
      '<input type="checkbox" name="properties" value="' + p + '"' + (w.properties.includes(p) ? ' checked' : '') + '><strong>' + esc(t('prop_' + p)) + '</strong></span>' +
      '<span class="muted small">' + esc(t('propHint_' + p)) + '</span></label>').join('') + '</div></div>';
  }
  if (name === 'nature') {
    const chosen = w.properties.length ? w.properties : properties;
    body = chosen.map(p => '<h3>' + esc(t('prop_' + p)) + '</h3>' + analogues[p].map(a => '<div class="analogue">' + esc(a[lang]) + '</div>').join('')).join('') +
      '<h3>' + esc(t('samplesTitle')) + '</h3><p class="muted small">' + esc(t('samplesHint')) + '</p><div class="grid">' +
      samples.map((x, i) => '<div class="card"><img src="' + esc(x.image) + '" alt="" style="inline-size:100%;border-radius:12px"><h3>' + esc(x[lang].title) + '</h3>' +
        '<p>' + esc(x[lang].idea) + '</p><button class="button link" type="button" data-sample="' + i + '">' + esc(t(s.sampleOpen === i ? 'hideHow' : 'showHow')) + '</button>' +
        (s.sampleOpen === i ? Object.entries(x[lang].closed.how).map(([p, a]) => '<p><strong>' + esc(t('prop_' + p)) + ':</strong> ' +
          howFields.map(f => esc(t('how_' + f)) + ' — ' + esc(a[f])).join('; ') + '</p>').join('') : '') + '</div>').join('') + '</div>';
  }
  if (name === 'how') {
    const chosen = w.properties;
    body = '<div class="part closed">' + closedTag(t) +
      (chosen.length ? chosen.map(p => {
        const a = w.closed.how[p] || {};
        return '<h3>' + esc(t('prop_' + p)) + '</h3>' + howFields.map(f => field('how.' + p + '.' + f, t('how_' + f), a[f] || '', { area: true, max: limits.how, hint: t('howHint_' + f) })).join('');
      }).join('') : '<p class="muted">' + esc(t('chooseFirst')) + '</p>') +
      field('details', t('details'), w.closed.details, { area: true, max: limits.details, hint: t('detailsHint') }) + '</div>';
  }
  if (name === 'draw') {
    body = '<div class="part open">' + openTag(t) +
      (w.picture && s.id ? '<img class="picture-preview" alt="" ' + pictureAttrs(s.id, w.picture.slice(0, 12)) + '>' : '<p class="muted">' + esc(t('noPictureYet')) + '</p>') +
      (w.picture && s.pictureState ? notice(t('pictureState_' + s.pictureState), s.pictureState === 'rejected' ? 'error' : '') : '') +
      '<label>' + esc(t('choosePicture')) + '<input type="file" name="picture" accept="image/*"></label><div data-picture-msg></div></div>' +
      '<div class="card stack" style="max-inline-size:none">' +
      (s.status === 'published' ? notice(t('isPublished'), 'ok') : s.consent ? '<p>' + esc(t('readyToPublish')) + '</p>' : notice(t('consentMissing'))) +
      '<div class="actions">' +
      (s.status === 'published' ? '' : '<button class="button sun" type="button" data-publish' + (s.consent ? '' : ' disabled') + '>' + esc(t('publish')) + '</button>') +
      '<label class="check"><input type="checkbox" data-help' + (s.help ? ' checked' : '') + (s.id ? '' : ' disabled') + '> ' + esc(t('askHelp')) + '</label>' +
      '</div></div>';
  }
  return body;
}

export async function render(ctx) {
  const { t, lang, user } = ctx;
  if (!user) { location.hash = '#/student'; return ''; }
  if (user.role !== 'student') return notice(t('signIn'), 'error');
  const s = await load(ctx);
  const name = steps[s.step];
  return '<p><a href="#/mine"><span class="back"></span>' + esc(t('myWorks')) + '</a></p>' +
    '<h1 dir="auto">' + esc(s.work.title || t('newInvention')) + '</h1>' +
    '<nav class="progress">' + steps.map((x, i) => '<button type="button" data-go="' + i + '" class="' + (i === s.step ? 'now' : i < s.step ? 'done' : '') + '">' +
      (i + 1) + '. ' + esc(t('step_' + x + '_title')) + '</button>').join('') + '</nav>' +
    (s.challenge ? '<div class="notice">🎯 ' + esc(t('yourChallenge')) + ': ' + esc(s.challenge[ctx.lang]) + '</div>' : '') +
    '<h2>' + esc(t('step_' + name + '_title')) + '</h2><p class="muted">' + esc(t('step_' + name + '_hint')) + '</p>' +
    '<form id="wizard" novalidate>' + stepHtml(t, lang, s) + '<div data-error aria-live="polite"></div>' +
    '<div class="actions">' + (s.step > 0 ? '<button class="button secondary" type="button" data-go="' + (s.step - 1) + '">' + esc(t('back')) + '</button>' : '') +
    (s.step < steps.length - 1 ? '<button class="button" type="button" data-go="' + (s.step + 1) + '">' + esc(t('next')) + '</button>' : '') +
    '<button class="button secondary" type="button" data-save>' + esc(t('saveDraft')) + '</button>' +
    (s.certificate ? '<a class="button link" href="#/certificate/' + esc(s.certificate) + '">' + esc(t('certificate')) + ' ' + esc(s.certificate) + '</a>' : '') +
    '</div><p class="muted small" data-saved>' + (s.savedAt ? esc(t('saved')) + ' · ' + esc(s.certificate || '') : '') + '</p></form>';
}

// Copies what is on the screen into the state.
function collect(form, s) {
  const w = s.work;
  const get = n => form.elements.namedItem(n);
  if (get('title')) w.title = get('title').value;
  if (get('idea')) w.idea = get('idea').value;
  if (get('area')) w.area = get('area').value;
  if (form.querySelector('[name=properties]')) w.properties = [...form.querySelectorAll('[name=properties]:checked')].map(x => x.value);
  form.querySelectorAll('[name^="how."]').forEach(el => {
    const [, p, f] = el.name.split('.');
    w.closed.how[p] = { senses: '', does: '', result: '', ...w.closed.how[p], [f]: el.value };
  });
  if (get('details')) w.closed.details = get('details').value;
  // Answers for properties the child un-ticked are dropped, so they are not kept as hidden text.
  for (const p of Object.keys(w.closed.how)) if (!w.properties.includes(p)) delete w.closed.how[p];
}

async function save(ctx, s) {
  if (!s.work.title.trim()) throw new Error('titleRequired');
  const saved = await ctx.backend.saveWork(s.work, s.id, s.version);
  Object.assign(s, { id: saved.id, version: saved.version, certificate: saved.certificate, savedAt: saved.savedAt });
  if (s.key !== '#/edit/' + saved.id) { s.key = '#/edit/' + saved.id; history.replaceState(null, '', '#/edit/' + saved.id); }
}

export function mount(root, ctx) {
  const s = state;
  if (!s) return;
  const form = root.querySelector('#wizard');
  const error = root.querySelector('[data-error]');
  const show = e => { error.innerHTML = notice(errorText(ctx.t, e), 'error'); };
  const go = async step => {
    collect(form, s);
    try {
      if (s.work.title.trim() || s.id) await save(ctx, s);
      else if (step > 0) throw new Error('titleRequired');
      s.step = step;
      ctx.refresh();
    } catch (e) { show(e); }
  };
  root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(Number(b.dataset.go))));
  root.querySelector('[data-save]').addEventListener('click', async () => {
    collect(form, s);
    try { await save(ctx, s); ctx.refresh(); } catch (e) { show(e); }
  });
  root.querySelectorAll('[data-sample]').forEach(b => b.addEventListener('click', () => {
    const i = Number(b.dataset.sample);
    s.sampleOpen = s.sampleOpen === i ? -1 : i;
    ctx.refresh();
  }));
  // Language switch re-renders the page: keep typed text first.
  document.querySelector('[data-lang]')?.addEventListener('click', () => collect(form, s), { capture: true });
  const file = form.elements.namedItem('picture');
  file?.addEventListener('change', async () => {
    const msg = root.querySelector('[data-picture-msg]');
    msg.innerHTML = notice(ctx.t('loading'));
    try {
      collect(form, s);
      if (!s.id) await save(ctx, s);
      const blob = await compressImage(file.files[0]);
      msg.innerHTML = notice(ctx.t('faceChecking'));
      // Shrinking can hide a small face, so the original is checked too: a face on either one counts.
      const face = await hasFace(file.files[0]) || await hasFace(blob);
      const saved = await ctx.backend.uploadPicture(s.id, blob, face);
      const fresh = await ctx.backend.work(s.id);
      Object.assign(s, { version: saved.version, certificate: saved.certificate, work: fresh.work, savedAt: saved.savedAt, pictureState: fresh.pictureState });
      ctx.refresh();
    } catch (e) { msg.innerHTML = notice(errorText(ctx.t, e), 'error'); }
  });
  root.querySelector('[data-publish]')?.addEventListener('click', async () => {
    collect(form, s);
    try {
      await save(ctx, s);
      await ctx.backend.publish(s.id);
      s.status = 'published';
      ctx.setFlash(ctx.t('publishedNow'));
      const id = s.id;
      state = null;
      ctx.go('#/work/' + id);
    } catch (e) { show(e); }
  });
  root.querySelector('[data-help]')?.addEventListener('change', async event => {
    try { await ctx.backend.setHelp(s.id, event.target.checked); s.help = event.target.checked; } catch (e) { event.target.checked = !event.target.checked; show(e); }
  });
}
