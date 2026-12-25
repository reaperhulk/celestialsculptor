// One thing to try next in open exploration: a sight not yet seen, then a record to set,
// then a record to beat.
import { systemIcon } from './icons.js';
import { PHENOMENA } from './phenomena.js';
import { RECORDS } from './records.js';

export function ideas(profile) {
  const seen = profile.seen || [],
    records = profile.records || {};
  return [
    ...PHENOMENA.filter(({ id }) => !seen.includes(id)).map((item) => ({
      id: item.id,
      name: item.name,
      text: item.hint,
      icon: item,
    })),
    ...RECORDS.filter(({ id }) => !records[id]).map(({ id, name, how }) => ({
      id: `record:${id}`,
      name,
      text: `Set a first record. ${how}`,
    })),
    ...RECORDS.filter(({ id }) => records[id]).map(({ id, name, how, show }) => ({
      id: `record:${id}`,
      name: `Beat ${show(records[id])}`,
      text: `${name}. ${how}`,
    })),
  ];
}
export function installIdeas(app) {
  const { $ } = app;
  let current = null,
    drawn = '';
  function show(sandbox) {
    $('idea').hidden = !sandbox;
    if (!sandbox) return;
    const all = ideas(app.profile),
      // An idea that has just come true gives way to the next one.
      idea = all.find(({ id }) => id === current) || all[0],
      key = `${idea.id} ${idea.name}`;
    current = idea.id;
    if (key === drawn) return;
    drawn = key;
    $('idea-name').textContent = idea.name;
    $('idea-text').textContent = idea.text;
    $('idea-icon').replaceChildren(...(idea.icon ? [systemIcon(idea.icon)] : []));
  }
  $('next-idea').onclick = () => {
    const all = ideas(app.profile);
    current = all[(all.findIndex(({ id }) => id === current) + 1) % all.length].id;
    show(true);
  };
  return { show };
}
