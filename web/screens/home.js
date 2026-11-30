import { esc } from '../ui.js';

export function render({ t, user }) {
  const start = user
    ? '<a class="button sun" href="#/' + (user.role === 'student' ? 'mine' : user.role === 'admin' ? 'admin' : 'teacher') + '">' + esc(t('myRoom')) + '</a>'
    : '<a class="button sun" href="#/student">' + esc(t('imStudent')) + '</a><a class="button secondary" href="#/teacher">' + esc(t('imTeacher')) + '</a>';
  return '<section class="hero"><div><h1>' + esc(t('tagline')) + '</h1><p>' + esc(t('homeIntro')) + '</p>' +
    '<div class="actions">' + start + '</div></div>' +
    '<img src="./assets/hero.svg" alt="" style="inline-size:100%;max-inline-size:420px;justify-self:center"></section>' +
    '<div class="steps3"><div>' + esc(t('homeHow1')) + '</div><div>' + esc(t('homeHow2')) + '</div><div>' + esc(t('homeHow3')) + '</div></div>';
}
