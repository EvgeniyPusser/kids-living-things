// "The world of living things": the main learning part of the site. Open to everyone, no sign-in.
//   #/world          what a living thing is + the seven worlds
//   #/world/<id>     one world (house, vehicle, aircraft, ship, factory, city, robot)
//   #/world/mind     how living things learn and remember together
import { worlds, anatomy, mindSteps, collective } from '../../shared/world.js';
import { esc } from '../ui.js';

const say = (text, lang) => esc(text[lang]);

// The body of a living house. Numbers match the list next to it; no words inside, so it works in both languages.
const houseBody = `<svg viewBox="0 0 400 330" role="img" class="diagram" aria-hidden="true">
  <rect x="0" y="0" width="400" height="330" rx="18" fill="#f0fdfa"/>
  <rect x="0" y="258" width="400" height="72" fill="#e7d8bd"/>
  <rect x="300" y="170" width="70" height="88" fill="none" stroke="#0f766e" stroke-width="3" stroke-dasharray="7 6"/>
  <path d="M60 258 V125 L180 55 L300 125 V258Z" fill="#fff" stroke="#0f766e" stroke-width="6" stroke-linejoin="round"/>
  <rect x="140" y="268" width="80" height="40" rx="8" fill="#ccfbf1" stroke="#0f766e" stroke-width="3"/>
  <rect x="232" y="276" width="34" height="24" rx="4" fill="#fef3c7" stroke="#b45309" stroke-width="2"/>
  <path d="M240 280v16M248 280v16M256 280v16" stroke="#b45309" stroke-width="2"/>
  <path d="M100 150 C 110 210, 150 240, 160 268 M230 110 C 220 190, 190 240, 185 268 M280 190 C 250 230, 215 250, 205 268" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="5 4"/>
  <path d="M75 245 H285 V140 M180 245 V160 H250" fill="none" stroke="#2563eb" stroke-width="5" stroke-linecap="round" opacity=".75"/>
  <circle cx="100" cy="150" r="6" fill="#f59e0b"/><circle cx="230" cy="110" r="6" fill="#f59e0b"/><circle cx="280" cy="190" r="6" fill="#f59e0b"/>
  <path d="M85 95 l8 14 -7 10 9 13" fill="none" stroke="#e11d48" stroke-width="3"/>
  <rect x="76" y="104" width="30" height="14" rx="4" transform="rotate(-25 91 111)" fill="#fde68a" stroke="#b45309" stroke-width="2"/>
  <path d="M180 55 C 160 30, 175 15, 196 10 C 196 32, 190 44, 180 55Z" fill="#22c55e"/>
  ${[[30, 200, 1], [232, 82, 2], [128, 205, 3], [180, 318, 4], [300, 112, 5], [60, 88, 6], [250, 318, 7], [335, 160, 8]]
    .map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="13" fill="#0f766e"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="system-ui">${n}</text>`).join('')}
</svg>`;

// One house learns, the shared memory keeps it, every house knows. No words inside.
const sharedMemory = `<svg viewBox="0 0 420 260" role="img" class="diagram" aria-hidden="true">
  <rect width="420" height="260" rx="18" fill="#eff6ff"/>
  <path d="M140 80 a40 40 0 0 1 70 -30 a45 45 0 0 1 80 15 a35 35 0 0 1 -5 65 h-140 a30 30 0 0 1 -5 -50z" fill="#fff" stroke="#2563eb" stroke-width="4"/>
  <circle cx="190" cy="85" r="5" fill="#2563eb"/><circle cx="215" cy="70" r="5" fill="#2563eb"/><circle cx="240" cy="90" r="5" fill="#2563eb"/><circle cx="265" cy="75" r="5" fill="#2563eb"/>
  <path d="M190 85 L215 70 L240 90 L265 75" stroke="#2563eb" stroke-width="2" fill="none"/>
  ${[60, 185, 310].map((x, i) => `<path d="M${x} 230 V190 L${x + 25} 170 L${x + 50} 190 V230Z" fill="${i === 0 ? '#fef3c7' : '#fff'}" stroke="#0f766e" stroke-width="4" stroke-linejoin="round"/>`).join('')}
  <path d="M85 168 C 100 140, 140 140, 160 132" fill="none" stroke="#f59e0b" stroke-width="4" marker-end="url(#a)"/>
  <path d="M230 132 V165 M275 128 C 300 140, 330 150, 335 165 M170 132 C 150 145, 110 150, 95 160" fill="none" stroke="#0f766e" stroke-width="3" stroke-dasharray="6 5" marker-end="url(#b)"/>
  <path d="M70 120 l10 -18 h-8 l10 -18" stroke="#e11d48" stroke-width="3" fill="none"/>
  <defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#f59e0b"/></marker>
  <marker id="b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#0f766e"/></marker></defs>
</svg>`;

const worldCard = (w, lang) => '<a class="card work-card" href="#/world/' + w.id + '"><div class="pic"><img loading="lazy" alt="" src="' + esc(w.images[0].src) + '"></div>' +
  '<div class="body"><h3>' + say(w.title, lang) + '</h3><p class="small">' + say(w.tagline, lang) + '</p></div></a>';

const guide = (src, text) => '<div class="guide"><img src="' + esc(src) + '" alt=""><div class="bubble">' + text + '</div></div>';

function overview(t, lang) {
  return '<section class="hero"><div><h1>' + esc(t('worldTitle')) + '</h1><p>' + esc(t('worldIntro')) + '</p>' +
    '<div class="actions"><a class="button sun" href="#/world/house">' + esc(t('startWithHouse')) + '</a><a class="button secondary" href="#/world/mind">' + esc(t('mindTitle')) + '</a></div></div>' +
    '<img class="hero-pic" src="./assets/world/robot-world.jpg" alt=""></section>' +
    '<h2>' + esc(t('anatomyTitle')) + '</h2><p class="muted">' + esc(t('anatomyHint')) + '</p>' +
    '<div class="anatomy">' + houseBody + '<ol class="organs">' + anatomy.map(o => '<li><span class="organ-icon">' + o.icon + '</span><div><strong>' + say(o.name, lang) + '</strong>' +
      '<p>' + say(o.text, lang) + '</p><p class="nature">🌿 ' + say(o.nature, lang) + '</p></div></li>').join('') + '</ol></div>' +
    '<h2>' + esc(t('worldsTitle')) + '</h2><div class="grid">' + worlds.map(w => worldCard(w, lang)).join('') + '</div>' +
    '<div class="card" style="margin-block-start:24px">' + guide('./assets/world/guide-4.jpg', esc(t('mindTeaser'))) +
    '<div class="actions"><a class="button" href="#/world/mind">' + esc(t('mindTitle')) + '</a></div></div>';
}

function oneWorld(t, lang, w, user) {
  const invent = (label, extra = '') => '<a class="button sun" href="' + (user?.role === 'student' ? '#/new?area=' + w.area + extra : '#/student') + '">✏️ ' + esc(label) + '</a>';
  const others = worlds.filter(x => x.id !== w.id);
  return '<p><a href="#/world"><span class="back"></span>' + esc(t('worldTitle')) + '</a></p>' +
    '<section class="hero"><div><h1>' + say(w.title, lang) + '</h1>' + guide(w.guide, say(w.tagline, lang)) + '</div>' +
    '<figure class="pic-figure"><img class="hero-pic" src="' + esc(w.images[0].src) + '" alt=""><figcaption>' + say(w.images[0].caption, lang) + '</figcaption></figure></section>' +
    '<div class="two compare"><div class="card"><h3>😐 ' + esc(t('todayLabel')) + '</h3><p>' + say(w.today, lang) + '</p></div>' +
    '<div class="card living"><h3>💚 ' + esc(t('livingLabel')) + '</h3><p>' + say(w.living, lang) + '</p></div></div>' +
    '<h2>' + esc(t('organsTitle')) + '</h2><div class="grid">' + w.organs.map(o => '<div class="card organ-card"><div class="organ-icon big">' + o.icon + '</div>' +
      '<h3>' + say(o.name, lang) + '</h3><p>' + say(o.text, lang) + '</p><p class="nature">🌿 ' + say(o.nature, lang) + '</p></div>').join('') + '</div>' +
    (w.images.length > 1 ? '<h2>' + esc(t('picturesTitle')) + '</h2><div class="grid">' + w.images.slice(1).map(i => '<figure class="card pic-figure" style="padding:0;margin:0">' +
      '<img loading="lazy" src="' + esc(i.src) + '" alt="" style="inline-size:100%;border-radius:16px 16px 0 0"><figcaption style="padding:10px 14px">' + say(i.caption, lang) + '</figcaption></figure>').join('') + '</div>' : '') +
    '<h2>' + esc(t('challengesTitle')) + '</h2><ol class="challenges">' + w.challenges.map((c, i) => '<li class="card"><p>' + say(c, lang) + '</p>' +
      invent(t('inventThis'), '&challenge=' + i) + '</li>').join('') + '</ol>' +
    '<div class="actions">' + invent(t('inventOwn')) + '</div>' +
    '<div class="card" style="margin-block-start:24px"><h3>🔎 ' + esc(t('portalTitle')) + '</h3><p>' + esc(t('portalHint')) + '</p>' +
      '<div class="actions"><a class="button secondary" href="https://portal.living-things.org/#/catalog?domain=' + w.portal + '" target="_blank" rel="noopener">' +
      esc(t('portalOpen')) + ' ' + esc(t('portalEnglish')) + '</a></div></div>' +
    '<h2>' + esc(t('otherWorlds')) + '</h2><div class="chips">' + others.map(x => '<a class="chip sun" style="font-size:1rem;padding:6px 14px" href="#/world/' + x.id + '">' + say(x.title, lang) + '</a>').join('') + '</div>';
}

function mind(t, lang, user) {
  return '<p><a href="#/world"><span class="back"></span>' + esc(t('worldTitle')) + '</a></p>' +
    '<h1>' + esc(t('mindTitle')) + '</h1><p>' + esc(t('mindIntro')) + '</p>' +
    '<ol class="ladder">' + mindSteps.map((s, i) => '<li style="--step:' + i + '"><strong>' + (i + 1) + '. ' + say(s.name, lang) + '</strong><span>' + say(s.text, lang) + '</span></li>').join('') + '</ol>' +
    '<h2>' + esc(t('collectiveTitle')) + '</h2><div class="anatomy">' + sharedMemory + '<div>' + collective.map(p => '<p>' + say(p, lang) + '</p>').join('') + '</div></div>' +
    '<div class="actions"><a class="button sun" href="' + (user?.role === 'student' ? '#/new' : '#/student') + '">✏️ ' + esc(t('inventOwn')) + '</a>' +
    (user ? '<a class="button secondary" href="#/gallery">' + esc(t('gallery')) + '</a>' : '') + '</div>';
}

export function render({ t, lang, params, user }) {
  const id = params[0];
  if (!id) return overview(t, lang);
  if (id === 'mind') return mind(t, lang, user);
  const w = worlds.find(x => x.id === id);
  if (!w) throw new Error('missing');
  return oneWorld(t, lang, w, user);
}
