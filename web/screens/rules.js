// Site rules in plain words. Draft by Claude; a lawyer checks the legal parts before the first school.
import { esc } from '../ui.js';

const sections = ['author', 'lineage', 'personal', 'teacher', 'complaints', 'consent', 'scientists', 'patent', 'delete'];

export function render({ t }) {
  return '<h1>' + esc(t('rules')) + '</h1><div class="stack" style="max-inline-size:760px">' +
    sections.map(s => '<section><h2>' + esc(t('rule_' + s + '_title')) + '</h2><p>' + esc(t('rule_' + s)) + '</p></section>').join('') + '</div>';
}
