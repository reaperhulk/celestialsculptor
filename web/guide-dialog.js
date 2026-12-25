// The field guide's pages, and the note that appears when something new is seen.
import { systemIcon } from './icons.js';
import { PHENOMENA, FieldGuide } from './phenomena.js';
import { RECORDS, RecordBook } from './records.js';

// A small cup, for beaten records.
const CUP = {
  rings: [],
  worlds: [
    [24, 24, 13, 'amber'],
    [24, 24, 5, 'star'],
  ],
};

export function installFieldGuide(app) {
  const { $ } = app,
    guide = new FieldGuide(),
    book = new RecordBook(),
    waiting = [];
  let timer = null;
  const label = () => {
    $('field-guide').textContent =
      `Field guide · ${app.profile.seen?.length || 0} / ${PHENOMENA.length}`;
  };
  const turnTo = (page) => {
    $('guide-page-seen').setAttribute('aria-pressed', String(page === 'seen'));
    $('guide-page-records').setAttribute('aria-pressed', String(page === 'records'));
    $('guide-title').textContent = page === 'seen' ? 'Things gravity does' : 'Your best so far';
  };
  function openRecords() {
    const records = app.profile.records || {},
      held = Object.keys(records).length;
    turnTo('records');
    $('guide-count').textContent = held
      ? 'Your best in any system, kept while you watch time pass.'
      : 'No records yet. Press play on any system and they start themselves.';
    $('guide-list').replaceChildren(
      ...RECORDS.map(({ id, name, how, show }) => {
        const li = document.createElement('li'),
          text = document.createElement('div'),
          title = document.createElement('strong'),
          value = document.createElement('b'),
          note = document.createElement('small');
        li.className = records[id] ? 'record found' : 'record unseen';
        li.dataset.record = id;
        title.textContent = name;
        value.textContent = records[id] ? show(records[id]) : 'Not yet';
        note.textContent = how;
        text.append(title, value, note);
        li.append(text);
        return li;
      }),
    );
    if (!$('guide-dialog').open) $('guide-dialog').showModal();
    $('guide-list').scrollTop = 0;
  }
  function open(focus) {
    turnTo('seen');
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
        li.append(systemIcon(item), text);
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
    eyebrow.textContent = item.record ? 'New record' : 'Field guide · first sighting';
    name.textContent = item.name;
    text.append(eyebrow, name);
    note.replaceChildren(systemIcon(item), text);
    note.onclick = () => (item.record ? openRecords() : open(item.id));
    timer = setTimeout(present, 5500);
  }
  $('field-guide').onclick = () => open();
  $('guide-page-seen').onclick = () => open();
  $('guide-page-records').onclick = openRecords;
  $('close-guide').onclick = () => $('guide-dialog').close();
  function announce(found) {
    if (found.length) {
      app.saveSeen(found.map((item) => item.id));
      label();
    }
    waiting.push(...found);
    if (waiting.length && timer === null) present();
  }
  return {
    label,
    // From the ground, where the sky can hold things worth seeing.
    look: (state, id, sky) => announce(guide.look(state, id, sky, app.profile.seen || [])),
    observe(state) {
      const found = guide.observe(state, app.profile.seen || []);
      const { best, beaten } = book.observe(state, app.profile.records || {});
      if (Object.keys(best).length) app.saveRecords(best);
      waiting.push(
        ...RECORDS.filter(({ id }) => beaten.includes(id)).map(({ id, name, show }) => ({
          ...CUP,
          record: true,
          name: `${name}: ${show(best[id])}`,
        })),
      );
      announce(found);
    },
  };
}
