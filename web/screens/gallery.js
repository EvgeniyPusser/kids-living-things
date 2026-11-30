// The gallery of published inventions from all schools (open parts only, nicknames only).
import { areas, properties } from '../../shared/model.js';
import { esc, notice } from '../ui.js';
import { workCard } from '../cards.js';

const filters = () => Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || ''));

export async function render({ t, user, backend }) {
  if (!user) { location.hash = '#/student'; return ''; }
  const f = filters();
  const page = Number(f.page) || 1;
  const data = await backend.gallery({ q: f.q, area: f.area, property: f.property, page });
  const option = (value, label, selected) => '<option value="' + value + '"' + (selected === value ? ' selected' : '') + '>' + esc(label) + '</option>';
  return '<h1>' + esc(t('gallery')) + '</h1><p class="muted">' + esc(t('galleryIntro')) + '</p>' +
    '<form class="filters" id="filters"><input type="search" name="q" value="' + esc(f.q || '') + '" placeholder="' + esc(t('search')) + '" dir="auto">' +
    '<select name="area">' + option('', t('allAreas'), f.area || '') + areas.map(a => option(a, t('area_' + a), f.area)).join('') + '</select>' +
    '<select name="property">' + option('', t('allProperties'), f.property || '') + properties.map(p => option(p, t('prop_' + p), f.property)).join('') + '</select>' +
    '<button class="button" type="submit">' + esc(t('find')) + '</button></form>' +
    (data.items.length ? '<div class="grid">' + data.items.map(w => workCard(t, w)).join('') + '</div>' : notice(t('galleryEmpty'))) +
    '<div class="actions">' + (page > 1 ? '<button class="button secondary" data-page="' + (page - 1) + '">' + esc(t('back')) + '</button>' : '') +
    (data.more ? '<button class="button secondary" data-page="' + (page + 1) + '">' + esc(t('more')) + '</button>' : '') + '</div>';
}

export function mount(root) {
  const form = root.querySelector('#filters');
  const go = extra => {
    const values = Object.fromEntries([...new FormData(form).entries(), ...Object.entries(extra)].filter(([, v]) => v));
    const query = new URLSearchParams(values).toString();
    location.hash = '#/gallery' + (query ? '?' + query : '');
  };
  form?.addEventListener('submit', event => { event.preventDefault(); go({}); });
  root.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => go({ page: b.dataset.page })));
}
