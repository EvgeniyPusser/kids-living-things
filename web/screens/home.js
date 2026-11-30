import { esc } from '../ui.js';
import { worlds } from '../../shared/world.js';

export function render({ t, user, lang }) {
  const start = user
    ? '<a class="button" href="#/' + (user.role === 'student' ? 'mine' : user.role === 'admin' ? 'admin' : 'teacher') + '">' + esc(t('myRoom')) + '</a>'
    : '<a class="button" href="#/student">' + esc(t('imStudent')) + '</a><a class="button secondary" href="#/teacher">' + esc(t('imTeacher')) + '</a>';
  return '<section class="hero"><div><h1>' + esc(t('tagline')) + '</h1><p>' + esc(t('homeIntro')) + '</p>' +
    '<div class="actions"><a class="button sun" href="#/world">🌍 ' + esc(t('exploreWorld')) + '</a>' + start + '</div></div>' +
    '<img class="hero-pic" src="./assets/world/robot-world.jpg" alt=""></section>' +
    '<div class="steps3"><div>' + esc(t('homeHow1')) + '</div><div>' + esc(t('homeHow2')) + '</div><div>' + esc(t('homeHow3')) + '</div></div>' +
    '<h2>' + esc(t('worldsTitle')) + '</h2><div class="grid">' + worlds.map(w => '<a class="card work-card" href="#/world/' + w.id + '"><div class="pic"><img loading="lazy" alt="" src="' +
      esc(w.images[0].src) + '"></div><div class="body"><h3>' + esc(w.title[lang]) + '</h3><p class="small">' + esc(w.tagline[lang]) + '</p></div></a>').join('') + '</div>';
}
