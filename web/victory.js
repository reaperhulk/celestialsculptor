// The moment a challenge is won: a card over the scene, never over the controls.
export const MEDALS = {
  economy: { name: 'Economy', symbol: '◆' },
  restraint: { name: 'Restraint', symbol: '✦' },
  swift: { name: 'Swift', symbol: '➤' },
};
export const MEDAL_TOTAL = 48;
export const medalName = (code) => MEDALS[code.split(':').at(-1)]?.name || code;

export function installVictory(app, { next, retry }) {
  const { $ } = app;
  const hide = () => {
    $('victory').hidden = true;
  };
  $('victory-next').onclick = () => {
    hide();
    next();
  };
  $('victory-retry').onclick = () => {
    hide();
    retry();
  };
  $('victory-close').onclick = hide;
  return {
    hide,
    // `before` lists the medal codes already owned for this challenge or contract.
    show({ heading, name, reward, nextLabel, assessment, before }) {
      $('victory-heading').textContent = heading;
      $('victory-name').textContent = name;
      $('victory-reward').textContent = reward;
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
