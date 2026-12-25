// The moment a challenge is won: a card over the scene, never over the controls.
export const MEDALS = {
  economy: { name: 'Economy', symbol: '◆' },
  restraint: { name: 'Restraint', symbol: '✦' },
  swift: { name: 'Swift', symbol: '➤' },
};
export const MEDAL_TOTAL = 48;
export const medalName = (code) => MEDALS[code.split(':').at(-1)]?.name || code;

// One line to paste beside a link: what was won, how, and how fast.
export function resultText(name, assessment, status) {
  const medals = (assessment?.mastery || [])
    .filter((medal) => medal.earned)
    .map((medal) => MEDALS[medal.code]?.symbol || '')
    .join('');
  return `Celestial Sculptor · ${name}${medals ? ` · ${medals}` : ''} · ${status.years.toFixed(1)} years. Can you do better?`;
}
export function installVictory(app, { next, retry, share }) {
  const { $ } = app;
  const hide = () => {
    $('victory').hidden = true;
  };
  let onward = next;
  $('victory-next').onclick = () => {
    hide();
    onward();
  };
  $('victory-retry').onclick = () => {
    hide();
    retry();
  };
  $('victory-share').onclick = share;
  $('victory-close').onclick = hide;
  return {
    hide,
    // `before` lists the medal codes already owned for this challenge or contract.
    show({ heading, name, reward, nextLabel, again, assessment, before, album = [] }) {
      onward = again ? retry : next;
      $('victory-heading').textContent = heading;
      $('victory-name').textContent = name;
      $('victory-reward').textContent = reward;
      $('victory-album').hidden = !album.length;
      $('victory-album').replaceChildren(
        ...album.map(({ card, save }) => {
          const keep = document.createElement('button');
          keep.title = 'Save this picture';
          keep.setAttribute('aria-label', `Save the postcard: ${card.textContent}`);
          keep.append(card);
          keep.onclick = save;
          return keep;
        }),
      );
      const medals = assessment?.mastery || [];
      $('victory-medals').replaceChildren(
        ...medals.map((medal) => {
          const li = document.createElement('li'),
            symbol = document.createElement('span'),
            label = document.createElement('span');
          const owned = before.includes(medal.code);
          li.className = medal.earned ? 'earned' : owned ? 'owned' : 'missed';
          symbol.className = 'medal-symbol';
          symbol.textContent = MEDALS[medal.code]?.symbol || '◆';
          symbol.setAttribute('aria-hidden', 'true');
          label.textContent = medal.earned
            ? `${medalName(medal.code)}${owned ? '' : ' · new'}`
            : owned
              ? `${medalName(medal.code)} · already yours`
              : medal.label;
          li.append(symbol, label);
          return li;
        }),
      );
      $('victory-next').textContent = nextLabel;
      $('victory-retry').hidden = medals.every(
        (medal) => medal.earned || before.includes(medal.code),
      );
      $('victory').hidden = false;
    },
  };
}
