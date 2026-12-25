const chapters = new Map([
  [0, 'First orbits'],
  [3, 'World building'],
  [6, 'Gravity and motion'],
  [10, 'Deep space'],
  [13, 'Master systems'],
]);
const ranks = [
  'Apprentice',
  'Orbit designer',
  'World builder',
  'Master sculptor',
  'System architect',
  'Keeper of the cosmos',
];
import { canPlay } from './progression.js';
import { MEDAL_TOTAL, medalName } from './victory.js';

export function installCampaignDialog(app) {
  const { $, confirmReset, reset } = app;
  $('campaign').onclick = () => {
    if (!app.ready) return;
    const profile = app.profile;
    $('mission-list').replaceChildren();
    const count = profile.completed.length;
    const rank = [3, 6, 10, 13, 16].filter((n) => count >= n).length;
    $('campaign-rank').textContent =
      `${ranks[rank]} · ${count}/${app.missions.length} discoveries · ${profile.mastery?.length || 0}/${MEDAL_TOTAL} medals`;
    app.missions.forEach((m, i) => {
      if (chapters.has(i)) {
        const heading = document.createElement('h3');
        const end = [...chapters.keys()].find((index) => index > i) ?? app.missions.length;
        heading.textContent = `${chapters.get(i)} · ${Math.max(0, Math.min(count, end) - i)}/${end - i}`;
        $('mission-list').append(heading);
      }
      const button = document.createElement('button');
      if (count === i) button.setAttribute('aria-current', 'step');
      if (i < count) button.classList.add('discovered');
      button.classList.add('mission-choice');
      button.disabled = !canPlay(profile, i);
      const number = document.createElement('span');
      number.className = 'mission-number';
      number.textContent = profile.completed.includes(i) ? '✓' : String(i + 1).padStart(2, '0');
      const label = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = m.name;
      const brief = document.createElement('small');
      brief.textContent = button.disabled ? `Unlock after ${app.missions[i - 1].name}` : m.brief;
      label.append(title, brief);
      const medals = (profile.mastery || [])
        .filter((code) => code.startsWith(`${i}:`))
        .map(medalName);
      if (medals.length) {
        const badge = document.createElement('small');
        badge.className = 'mastery-badge';
        badge.textContent = '◇ ' + medals.join(' · ');
        label.append(badge);
      }
      button.append(number, label);
      button.onclick = () => {
        $('mission-dialog').close();
        confirmReset(() => reset(i));
      };
      $('mission-list').append(button);
    });
    $('mission-dialog').showModal();
    if (count >= 3)
      $('mission-list')
        .querySelector('[aria-current], .mission-choice:last-child')
        ?.scrollIntoView({ block: 'center' });
    else $('mission-list').scrollTop = 0;
  };
  $('close-missions').onclick = () => $('mission-dialog').close();
}
