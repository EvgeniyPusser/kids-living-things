// A work card for the gallery and "my inventions".
import { esc } from './ui.js';

// A work's picture: app.js fills the address in after the page is drawn (online the picture comes from the database).
export const pictureAttrs = (id, stamp = '') => 'data-pic="' + esc(id) + '" data-v="' + esc(stamp) + '"';

export function workCard(t, w, { extra = '' } = {}) {
  return '<a class="card work-card" href="#/work/' + esc(w.id) + '">' +
    '<div class="pic">' + (w.hasPicture ? '<img alt="" ' + pictureAttrs(w.id, w.updated || '') + '>' : '<span style="font-size:3rem">💡</span>') + '</div>' +
    '<div class="body"><h3 dir="auto">' + esc(w.title) + '</h3>' +
    (w.idea ? '<p class="small" dir="auto">' + esc(w.idea) + '</p>' : '') +
    '<div class="chips">' + (w.area ? '<span class="chip sun">' + esc(t('area_' + w.area)) + '</span>' : '') +
    (w.properties || []).map(p => '<span class="chip">' + esc(t('prop_' + p)) + '</span>').join('') + '</div>' +
    (w.nickname ? '<p class="muted small"><span dir="auto">' + esc(w.nickname) + '</span> · <span dir="auto">' + esc(w.school) + '</span>' +
      (w.children ? ' · 🌱 ' + w.children : '') + '</p>' : '') + extra + '</div></a>';
}
