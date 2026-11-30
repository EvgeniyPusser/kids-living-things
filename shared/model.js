// The invention passport for teenagers. Open part = what the gallery shows; closed part = only the author.
export const areas = ['house', 'vehicle', 'aircraft', 'ship', 'factory', 'city', 'robot', 'other'];
export const properties = ['keeps', 'heals', 'senses', 'adapts', 'learns', 'grows'];
// Kids' properties → the main portal's properties, for later analysis next to scientists' passports.
export const portalProperty = {
  keeps: ['preservation', 'regulation'],
  heals: ['recovery'],
  senses: ['diagnosis'],
  adapts: ['adaptation'],
  learns: ['inheritance'],
  grows: []
};
export const howFields = ['senses', 'does', 'result'];
export const limits = { title: 120, idea: 300, details: 20000, how: 2000, parents: 5 };

export const emptyWork = () => ({ title: '', idea: '', area: '', properties: [], parents: [], picture: null, closed: { how: {}, details: '' } });

const text = value => typeof value === 'string';
const filled = value => text(value) && value.trim() !== '';

export function validateWork(work, { publish = false } = {}) {
  const errors = new Set();
  if (!work || typeof work !== 'object') return ['invalid'];
  const { title, idea = '', area = '', parents = [], closed = { how: {}, details: '' } } = work;
  const props = work.properties ?? [];
  if (!filled(title)) errors.add('titleRequired');
  if (![title ?? '', idea, area].every(text) || !Array.isArray(props) || !Array.isArray(parents)
    || !closed || typeof closed !== 'object' || !text(closed.details ?? '') || typeof (closed.how ?? {}) !== 'object') return ['invalid', ...errors];
  if (props.some(p => !properties.includes(p)) || new Set(props).size !== props.length) errors.add('invalid');
  if (area && !areas.includes(area)) errors.add('invalid');
  if (parents.some(p => !text(p)) || new Set(parents).size !== parents.length) errors.add('invalid');
  if (parents.length > limits.parents) errors.add('tooManyParents');
  if ((title ?? '').length > limits.title || idea.length > limits.idea || (closed.details ?? '').length > limits.details) errors.add('tooLong');
  for (const [prop, answer] of Object.entries(closed.how ?? {})) {
    if (!properties.includes(prop) || !answer || typeof answer !== 'object') { errors.add('invalid'); continue; }
    for (const field of howFields) {
      const value = answer[field] ?? '';
      if (!text(value)) errors.add('invalid');
      else if (value.length > limits.how) errors.add('tooLong');
    }
  }
  if (publish) {
    if (!filled(idea)) errors.add('ideaRequired');
    if (!area) errors.add('areaRequired');
    if (!props.length) errors.add('propertyRequired');
    if (!work.picture) errors.add('pictureRequired');
  }
  return [...errors];
}

// Copies only known fields, so unknown keys sent by a client never get stored.
export function cleanWork(work) {
  const how = {};
  for (const prop of properties) {
    const answer = work.closed?.how?.[prop];
    if (answer) how[prop] = Object.fromEntries(howFields.map(f => [f, answer[f] ?? '']));
  }
  return {
    title: work.title.trim(), idea: (work.idea ?? '').trim(), area: work.area ?? '', properties: [...(work.properties ?? [])],
    parents: [...(work.parents ?? [])], picture: work.picture ?? null, closed: { how, details: work.closed?.details ?? '' }
  };
}

export const openPart = work => ({
  title: work.title, idea: work.idea, area: work.area, properties: work.properties, parents: work.parents, picture: work.picture
});
