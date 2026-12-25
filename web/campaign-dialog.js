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
import { MISSION_ICONS, contractIcon, systemIcon } from './icons.js';
import { canPlay } from './progression.js';
import {
  CONTRACT_UNLOCK,
  contractMedals,
  contractTitle,
  dailyNumber,
  dailyStreak,
  isDefense,
  isExodus,
  isBreakaway,
  isTour,
  nextContract,
  nextExodus,
  nextRescue,
  nextBreakaway,
  nextTour,
  watchNumber,
  wonBefore,
} from './contracts.js';
import { MEDAL_TOTAL, medalName } from './victory.js';

export function installCampaignDialog(app) {
  const { $, confirmReset, reset, send } = app;
  // Cards above the campaign: the ladder, today's contract, the next rescue, exodus, tour and breakaway, and the long watch.
  async function listContracts(profile) {
    const list = $('contract-list');
    if (profile.completed.length < CONTRACT_UNLOCK) {
      const note = document.createElement('p');
      note.textContent = `Contracts open after ${CONTRACT_UNLOCK} discoveries: endless generated challenges, rescues, probes to fly past other worlds or free from black holes, worlds to carry away from dying stars, and a new one every day.`;
      list.replaceChildren(note);
      return;
    }
    const rung = nextContract(profile.contracts),
      today = dailyNumber(),
      streak = dailyStreak(profile.contracts);
    const heading = document.createElement('h3');
    heading.textContent = `Contracts · ${rung - 1} fulfilled${streak ? ` · ${streak}-day streak` : ''}`;
    const cards = await Promise.all(
      [
        rung,
        today,
        nextRescue(profile.contracts),
        nextExodus(profile.contracts),
        nextTour(profile.contracts),
        nextBreakaway(profile.contracts),
        watchNumber(),
      ].map(async (number) => {
        const { definition } = await send('contract', { number }),
          done = profile.contracts?.[number] !== undefined,
          button = document.createElement('button'),
          label = document.createElement('small'),
          title = document.createElement('strong'),
          brief = document.createElement('small');
        button.className = 'contract-choice';
        label.className = 'contract-label';
        label.textContent = contractTitle(number) + (done ? ' · ✓' : '');
        title.textContent = definition.name;
        brief.textContent = definition.brief;
        button.append(
          systemIcon(
            contractIcon(
              definition,
              isExodus(number)
                ? 'exodus'
                : isTour(number)
                  ? 'tour'
                  : isBreakaway(number)
                    ? 'breakaway'
                    : isDefense(number) && 'rescue',
            ),
          ),
          label,
          title,
          brief,
        );
        if (number === watchNumber()) {
          const best = profile.records?.watch;
          brief.textContent = `${definition.brief} A new sky each Monday.${best ? ` Your longest: ${best} years.` : ''}`;
        }
        const medals = contractMedals(profile, number);
        if (medals.length) {
          const badge = document.createElement('small');
          badge.className = 'mastery-badge';
          badge.textContent = '◇ ' + medals.map(medalName).join(' · ');
          button.append(badge);
        }
        const begin = (chosen) => {
            $('mission-dialog').close();
            confirmReset(() => reset(null, { contract: chosen }));
          },
          slot = document.createElement('div');
        button.onclick = () => begin(number);
        slot.className = 'contract-slot';
        slot.append(button);
        // Everything won before stays open, for the medals still missing.
        const earlier = wonBefore(profile.contracts, number);
        if (earlier.length) {
          const again = document.createElement('select'),
            first = document.createElement('option'),
            series = contractTitle(number).split(' ')[0].toLowerCase();
          again.className = 'contract-again';
          again.setAttribute('aria-label', `Play an earlier ${series} again`);
          first.textContent = `Play an earlier ${series} again`;
          first.value = '';
          again.append(
            first,
            ...earlier.map((won) => {
              const option = document.createElement('option'),
                held = contractMedals(profile, won);
              option.value = String(won);
              option.textContent = `${contractTitle(won)} · ${held.length === 3 ? 'every medal' : `${held.length} of 3 medals`}`;
              return option;
            }),
          );
          again.onchange = () => again.value && begin(Number(again.value));
          slot.append(again);
        }
        return slot;
      }),
    );
    list.replaceChildren(heading, ...cards);
  }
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
      button.append(number, systemIcon(MISSION_ICONS[i]), label);
      button.onclick = () => {
        $('mission-dialog').close();
        confirmReset(() => reset(i));
      };
      $('mission-list').append(button);
    });
    const dialog = $('mission-dialog'),
      open = count >= CONTRACT_UNLOCK;
    $('atlas-parts').hidden = !open;
    dialog.showModal();
    dialog.scrollTop = 0;
    listContracts(profile)
      .catch((error) => app.toast(error.message))
      .then(() => {
        // The next discovery is the way on, until all of them are made.
        const next = open && $('mission-list').querySelector('[aria-current]');
        if (next) next.scrollIntoView({ block: 'center' });
        mark();
      });
  };
  const parts = [...document.querySelectorAll('#atlas-parts button')];
  for (const button of parts)
    button.onclick = () => $(button.dataset.part).scrollIntoView({ block: 'start' });
  // Which part of the atlas is on screen.
  function mark() {
    const middle = $('mission-dialog').getBoundingClientRect(),
      below = $('mission-list').getBoundingClientRect().top < middle.top + middle.height / 2,
      here = below ? 'mission-list' : 'contract-list';
    for (const button of parts)
      button.toggleAttribute('aria-current', button.dataset.part === here);
  }
  $('mission-dialog').addEventListener('scroll', mark, { passive: true });
  $('close-missions').onclick = () => $('mission-dialog').close();
}
