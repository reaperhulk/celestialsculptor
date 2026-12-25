// The field guide's pages, and the note that appears when something new is seen.
import { PHENOMENA, FieldGuide } from './phenomena.js';

const SVG = 'http://www.w3.org/2000/svg';
export function phenomenonIcon({ rings, worlds }) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attributes, className) => {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.setAttribute('class', className);
    svg.append(node);
  };
  for (const [cx, cy, rx, ry, turn = 0] of rings)
    add('ellipse', { cx, cy, rx, ry, transform: `rotate(${turn} ${cx} ${cy})` }, 'ring');
  for (const [cx, cy, r, color] of worlds) add('circle', { cx, cy, r }, `body-${color}`);
  return svg;
}

export function installFieldGuide(app) {
  const { $ } = app,
    guide = new FieldGuide(),
    waiting = [];
  let timer = null;
  const label = () => {
    $('field-guide').textContent =
      `Field guide · ${app.profile.seen?.length || 0} / ${PHENOMENA.length}`;
  };
  function open(focus) {
    const seen = app.profile.seen || [];
    $('guide-count').textContent = seen.length
      ? `${seen.length} of ${PHENOMENA.length} seen. They count wherever you find them, in challenges or the sandbox.`
      : 'Nothing seen yet. Everything here can happen in your own systems, in challenges or the sandbox.';
    $('guide-list').replaceChildren(
      ...PHENOMENA.map((item) => {
        const li = document.createElement('li'),
          text = document.createElement('div'),
          name = document.createElement('strong'),
          note = document.createElement('small'),
          found = seen.includes(item.id);
        li.className = found ? 'found' : 'unseen';
        li.dataset.phenomenon = item.id;
        name.textContent = item.name;
        note.textContent = found ? item.note : item.hint;
        text.append(name, note);
        li.append(phenomenonIcon(item), text);
        return li;
      }),
    );
    if (!$('guide-dialog').open) $('guide-dialog').showModal();
    $('guide-list').scrollTop = 0;
    if (focus)
      $('guide-list')
        .querySelector(`[data-phenomenon="${focus}"]`)
        ?.scrollIntoView({ block: 'center' });
  }
  function present() {
    const item = waiting.shift(),
      note = $('phenomenon');
    timer = null;
    note.hidden = !item;
    if (!item) return;
    const text = document.createElement('span'),
      eyebrow = document.createElement('small'),
      name = document.createElement('strong');
    eyebrow.textContent = 'Field guide · first sighting';
    name.textContent = item.name;
    text.append(eyebrow, name);
    note.replaceChildren(phenomenonIcon(item), text);
    note.onclick = () => open(item.id);
    timer = setTimeout(present, 5500);
  }
  $('field-guide').onclick = () => open();
  $('close-guide').onclick = () => $('guide-dialog').close();
  return {
    label,
    observe(state) {
      const found = guide.observe(state, app.profile.seen || []);
      if (!found.length) return;
      app.saveSeen(found.map((item) => item.id));
      label();
      waiting.push(...found);
      if (timer === null) present();
    },
  };
}
