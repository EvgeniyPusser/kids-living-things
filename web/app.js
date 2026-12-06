// Router, layout and language switch. Each screen module exports render(ctx) → HTML (or a promise of it)
// and optionally mount(root, ctx) to wire up events after the HTML is in the page.
import { t as translate, dir } from '../shared/i18n.js';
import { backend, local } from './backend.js';
import { esc } from './ui.js';

const routes = [
  [/^\/?$/, 'home'],
  [/^\/world(?:\/([\w-]+))?$/, 'world'],
  [/^\/student$/, 'auth', { mode: 'student' }],
  [/^\/teacher\/class\/([\w-]+)$/, 'teacher', { view: 'class' }],
  [/^\/teacher$/, 'teacher'],
  [/^\/mine$/, 'mine'],
  [/^\/new$/, 'wizard'],
  [/^\/new\/from\/([\w-]+)$/, 'wizard', { from: true }],
  [/^\/edit\/([\w-]+)$/, 'wizard', { edit: true }],
  [/^\/work\/([\w-]+)$/, 'work'],
  [/^\/gallery$/, 'gallery'],
  [/^\/certificate\/([\w-]+)$/, 'certificate'],
  [/^\/verify(?:\/([\w-]+))?$/, 'verify'],
  [/^\/admin$/, 'admin'],
  [/^\/rules$/, 'rules'],
  [/^\/password$/, 'password'],
  [/^\/forgot$/, 'forgot'],
  [/^\/new-password$/, 'account', { view: 'reset' }],
  [/^\/account$/, 'account']
];

const state = {
  lang: stored('kids-lang') === 'en' ? 'en' : 'he',
  user: null,
  profileMissing: false,
  flash: null,
  unread: 0
};

function stored(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    // Works without local storage too.
  }
}

const t = key => translate(key, state.lang);
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };

function setLanguage(lang) {
  state.lang = lang;
  stored('kids-lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = dir(lang);
}

// The adults' portal: children only look there, no account needed. It opens in English.
const portal = 'https://portal.living-things.org/#/catalog';

function header() {
  const user = state.user;
  const links = [['#/world', t('worldNav')]];
  if (user?.role === 'student') links.push(['#/mine', t('myWorks')], ['#/gallery', t('gallery')]);
  if (user?.role === 'teacher') links.push(['#/teacher', t('myClasses')]);
  if (user?.role === 'teacher' && user.status === 'approved') links.push(['#/gallery', t('gallery')]);
  if (user?.role === 'admin') links.push(['#/admin', t('admin')], ['#/gallery', t('gallery')]);
  if (user && user.role !== 'student') links.push(['#/account', t('myAccount')]);
  return '<div class="bar"><a class="brand" href="#/"><img src="./assets/icon.svg" alt="">' + esc(t('siteName')) + '</a>' +
    links.map(([href, label]) => '<a class="nav" href="' + href + '">' + esc(label) +
      (href === '#/mine' && state.unread ? '<span class="badge">' + state.unread + '</span>' : '') + '</a>').join('') +
    '<a class="nav" href="' + portal + '" target="_blank" rel="noopener">' + esc(t('portalNav')) + ' <span class="small">' + esc(t('portalEnglish')) + '</span></a>' +
    '<button class="nav" data-lang lang="' + (state.lang === 'he' ? 'en' : 'he') + '">' + esc(t('switchLanguage')) + '</button>' +
    (user ? '<span class="small" dir="auto">' + esc(user.nickname || user.name) + '</span><button class="nav" data-logout>' + esc(t('signOut')) + '</button>' : '') +
    '</div>';
}

function footer() {
  return '<div class="bar"><a href="#/rules">' + esc(t('rules')) + '</a><a href="#/verify">' + esc(t('verify')) + '</a>' +
    '<a href="#/admin">' + esc(t('admin')) + '</a>' +
    '<a href="' + portal + '" target="_blank" rel="noopener">' + esc(t('portalNav')) + ' ' + esc(t('portalEnglish')) + '</a><span>Living Things</span></div>';
}

let generation = 0;
let navigated = true;
async function render() {
  const fresh = navigated;
  navigated = false;
  const mine = ++generation;
  const path = decodeURIComponent(location.hash.replace(/^#/, '').split('?')[0]) || '/';
  const route = routes.find(([pattern]) => pattern.test(path));
  const main = document.querySelector('#main');
  document.querySelector('#header').innerHTML = header();
  document.querySelector('#footer').innerHTML = footer();
  if (!route) { main.innerHTML = '<h1>' + esc(t('notFound')) + '</h1>'; return; }
  let [pattern, name, extra = {}] = route;
  // After a teacher reset the child first chooses their own password; nothing else opens until then.
  if (state.user?.mustChange) name = 'password';
  const params = path.match(pattern).slice(1);
  const flash = state.flash;
  state.flash = null;
  const ctx = { t, lang: state.lang, user: state.user, profileMissing: state.profileMissing, local, backend, go, params, ...extra, flash, navigated: fresh,
    refresh: render, setFlash: (text, kind = 'ok') => { state.flash = { text, kind }; },
    signedIn: async () => { await loadSession(); },
    isCurrent: () => mine === generation };
  try {
    const screen = await import('./screens/' + name + '.js');
    const html = await screen.render(ctx);
    if (mine !== generation) return;
    main.innerHTML = (flash ? '<div class="notice ' + flash.kind + '" role="status">' + esc(flash.text) + '</div>' : '') + html;
    screen.mount?.(main, ctx);
    fillPictures(main);
  } catch (error) {
    if (mine !== generation) return;
    const key = error.message;
    let text;
    try { text = t(key); } catch { text = t('error'); }
    main.innerHTML = '<div class="notice error" role="alert">' + esc(text) + '</div>';
    console.error(error);
  }
}

// Pictures of works are drawn as <img data-pic="id" data-v="version">; their address comes from the backend.
function fillPictures(root) {
  for (const img of root.querySelectorAll('img[data-pic]:not([src])')) {
    Promise.resolve(backend.pictureSource(img.dataset.pic, img.dataset.v)).then(src => { img.src = src; }, () => img.remove());
  }
}

async function loadSession() {
  const result = await backend.session();
  state.user = result.user;
  state.profileMissing = !!result.profileMissing;
  await countUnread();
}

async function countUnread() {
  state.unread = 0;
  if (state.user?.role !== 'student') return;
  try { state.unread = (await backend.notifications()).filter(n => !n.read).length; } catch { /* not important */ }
}

document.addEventListener('click', async event => {
  const lang = event.target.closest('[data-lang]');
  if (lang) { setLanguage(lang.getAttribute('lang')); render(); }
  if (event.target.closest('[data-logout]')) {
    try { await backend.logout(); } catch { /* signed out locally anyway */ }
    state.user = null;
    state.profileMissing = false;
    state.unread = 0;
    // Stay where you are: on the teacher or admin page the sign-in form appears right away.
    const here = location.hash.split('?')[0];
    if (['#/teacher', '#/admin', '#/student', '#/verify', '#/rules'].includes(here) || here.startsWith('#/verify/')) render(); else go('#/');
  }
});
window.addEventListener('hashchange', () => { navigated = true; render(); document.querySelector('#main').focus({ preventScroll: true }); window.scrollTo(0, 0); });

// The real address of the site on this computer. Opened elsewhere (PyCharm's preview, a file), nothing can sign in.
const home = 'http://localhost:4300';

setLanguage(state.lang);
try { await loadSession(); } catch (error) {
  state.user = null;
  if (error.message === 'noServer' && ['localhost', '127.0.0.1'].includes(location.hostname) && location.origin !== home) {
    // Our server is running: just go there. Not running: say so instead of failing at every sign-in.
    try { await fetch(home + '/api/session', { mode: 'no-cors' }); location.replace(home + '/' + location.hash); } catch { /* shown below */ }
  }
  if (error.message === 'noServer' && local) state.flash = { text: t('noServer'), kind: 'error' };
}
// Back from a link in a letter (confirmation, password reset, new email): open the screen it was sent for.
const next = new URLSearchParams(location.search).get('kids-next');
if (next?.startsWith('#/')) history.replaceState(null, '', location.pathname + next);
render();
