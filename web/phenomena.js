import { cometActivity, isComet } from './effects.js';
import { ERUPTING, squeeze } from './tides.js';
import { ignited, primary } from './geometry.js';
import { lifeStage, lifeYears } from './life.js';
import { isDark, isHole, isPulsar } from './old-star.js';

// The field guide: things gravity does that are worth seeing once. Everything here
// reads ordinary snapshots, so the guide watches challenges and the sandbox alike.
const TICKS = 512,
  EARTH = 3.003e-6;
const told = (s, words) => s.fresh.some((e) => e.kind === 'life' && words.test(e.text));
const isWorld = (body) => body.id !== 0 && body.kind !== 'dust';
const spinOf = (body, star) =>
  Math.sign(
    (body.pos.x - star.pos.x) * (body.vel.y - star.vel.y) -
      (body.pos.y - star.pos.y) * (body.vel.x - star.vel.x),
  );
const collided = (s, test) => s.fresh.some((e) => e.kind === 'collision' && e.impact && test(e));
const moonCounts = (s) => {
  const counts = new Map();
  for (const body of s.bodies)
    if (body.parent !== null) counts.set(body.parent, (counts.get(body.parent) || 0) + 1);
  return counts;
};
// Two worlds sharing one path, about a sixth of a turn apart.
function trojans(s) {
  const star = s.bodies[0],
    worlds = s.bodies
      .filter((b) => b.id !== 0 && b.parent === null && s.orbit(b)?.calm)
      .slice(0, 200)
      .map((b) => ({ b, a: axis(s.orbit(b)) }))
      .sort((p, q) => p.a - q.a);
  for (let i = 1; i < worlds.length; i++) {
    const [p, q] = [worlds[i - 1], worlds[i]];
    if (q.a / p.a > 1.04 || spinOf(p.b, star) !== spinOf(q.b, star)) continue;
    const angle = (b) => Math.atan2(b.pos.y - star.pos.y, b.pos.x - star.pos.x),
      gap = Math.abs(
        Math.atan2(Math.sin(angle(p.b) - angle(q.b)), Math.cos(angle(p.b) - angle(q.b))),
      );
    if (gap > 0.5 && gap < 1.9) return true;
  }
  return false;
}
// Lost to a fall or a strike, rather than by starting something new.
const struck = ({ state, id }) =>
  state.events.some(
    (e) =>
      (e.body === id && ['absorb', 'disruption'].includes(e.kind)) || e.impact?.consumed === id,
  );
const axis = (orbit) => (orbit.periapsis + orbit.apoapsis) / 2;
// `sight` entries are seen by standing on a world: they get its sky and what is left of it.
// `years` asks for the condition to last without a break. Icons are drawn on a
// 48-unit square: rings are [cx, cy, rx, ry, turn], worlds are [cx, cy, r, color].
export const PHENOMENA = [
  {
    id: 'garden',
    name: 'A garden in the light',
    hint: 'Keep a whole orbit inside the green band.',
    note: 'Liquid water needs an orbit that never strays too near or too far.',
    years: 2,
    test: (s) => s.status.habitable >= 1,
    rings: [[24, 24, 16, 16]],
    worlds: [
      [24, 24, 5, 'star'],
      [40, 24, 4, 'green'],
    ],
  },
  {
    id: 'gardens',
    name: 'Three gardens',
    hint: 'Fit three worlds in the green band for ten years.',
    note: 'The seven worlds of TRAPPIST-1 crowd this closely around one small star.',
    years: 10,
    test: (s) => s.status.habitable >= 3,
    rings: [
      [24, 24, 11, 11],
      [24, 24, 15.5, 15.5],
      [24, 24, 20, 20],
    ],
    worlds: [
      [24, 24, 4, 'star'],
      [35, 24, 3, 'green'],
      [16, 11, 3, 'green'],
      [14, 41, 3, 'green'],
    ],
  },
  {
    id: 'amber-garden',
    name: 'By amber light',
    hint: 'Grow a garden beside the smallest star.',
    note: 'Dim stars are the most common in the galaxy, and the longest lived.',
    years: 10,
    test: (s) => s.config.star_mass < 0.8 && s.status.habitable >= 1,
    rings: [[24, 24, 11, 11]],
    worlds: [
      [24, 24, 6, 'red'],
      [35, 24, 3.5, 'green'],
    ],
  },
  {
    id: 'blue-garden',
    name: 'By blue light',
    hint: 'Grow a garden beside the largest star.',
    note: 'A brighter star pushes its habitable band outward, and burns out sooner.',
    years: 10,
    test: (s) => s.config.star_mass > 1.2 && s.status.habitable >= 1,
    rings: [[24, 24, 19, 19]],
    worlds: [
      [24, 24, 8, 'blue'],
      [43, 24, 3.5, 'green'],
    ],
  },
  {
    id: 'merger',
    name: 'Two become one',
    hint: 'Let two bodies meet gently.',
    note: 'Slow meetings merge. This is how every planet you know was built.',
    test: (s) => collided(s, () => true),
    rings: [],
    worlds: [
      [18, 24, 9, 'rock'],
      [31, 24, 7, 'amber'],
    ],
  },
  {
    id: 'giant-impact',
    name: 'A day like the Moon’s first',
    hint: 'Merge two worlds of similar size, each at least one Earth.',
    note: 'A strike like this on the young Earth is thought to have made our Moon.',
    test: (s) =>
      collided(s, ({ impact }) => {
        const [small, large] = [...impact.masses].sort((a, b) => a - b);
        return small >= EARTH * 0.95 && small / large >= 0.4;
      }),
    rings: [],
    worlds: [
      [17, 28, 11, 'rock'],
      [33, 16, 9, 'rock'],
      [26, 21, 3, 'star'],
    ],
  },
  {
    id: 'graze',
    name: 'Hit and run',
    hint: 'Make two bodies touch and part.',
    note: 'Mercury may have lost most of its mantle in a glancing blow.',
    test: (s) => s.fresh.some((e) => e.kind === 'graze'),
    rings: [],
    worlds: [
      [16, 31, 8, 'rock'],
      [34, 17, 7, 'ice'],
      [25, 24, 1.6, 'star'],
      [28, 28, 1, 'star'],
      [22, 20, 1, 'star'],
    ],
  },
  {
    id: 'disruption',
    name: 'Shattered',
    hint: 'Collide two worlds far too fast.',
    note: 'Past a certain speed gravity cannot gather the pieces again.',
    test: (s) => s.fresh.some((e) => e.kind === 'disruption'),
    rings: [],
    worlds: [
      [24, 24, 5, 'rock'],
      [12, 15, 3, 'rock'],
      [36, 13, 2.5, 'rock'],
      [37, 33, 3.4, 'rock'],
      [15, 36, 2, 'rock'],
      [25, 9, 1.5, 'rock'],
    ],
  },
  {
    id: 'absorb',
    name: 'Into the fire',
    hint: 'Send something into the star.',
    note: 'Some stars carry the chemical trace of planets they swallowed.',
    test: (s) => !isHole(s) && s.fresh.some((e) => e.kind === 'absorb'),
    rings: [[16, 24, 6, 18, 35]],
    worlds: [
      [27, 30, 10, 'star'],
      [15, 11, 3, 'rock'],
    ],
  },
  {
    id: 'escape',
    name: 'Gone for good',
    hint: 'Let a world leave the system.',
    note: 'Starless planets drift between the stars, perhaps as many as the stars.',
    test: (s) => s.fresh.some((e) => e.kind === 'escape'),
    rings: [[10, 44, 30, 34, 20]],
    worlds: [
      [9, 39, 4, 'star'],
      [39, 11, 4, 'ice'],
    ],
  },
  {
    id: 'slingshot',
    name: 'Slingshot',
    hint: 'Have gravity throw out a world that began in orbit.',
    note: 'Both Voyagers borrowed speed from Jupiter this way.',
    test: (s) => s.status.assisted_ejections >= 1,
    rings: [[18, 34, 20, 12, -35]],
    worlds: [
      [18, 32, 8, 'giant'],
      [40, 9, 3, 'rock'],
    ],
  },
  {
    id: 'dust-world',
    name: 'Dust to dawn',
    hint: 'Grow a planet from debris alone.',
    note: 'Grains gather into pebbles, pebbles into boulders, and boulders into worlds.',
    test: (s) => s.status.formed >= 1,
    rings: [[24, 24, 19, 8]],
    worlds: [
      [24, 24, 6, 'rock'],
      [6, 26, 1.5, 'dust'],
      [12, 19, 1.2, 'dust'],
      [38, 29, 1.6, 'dust'],
      [42, 21, 1.2, 'dust'],
      [16, 31, 1.3, 'dust'],
      [31, 16, 1.4, 'dust'],
    ],
  },
  {
    id: 'ice-rain',
    name: 'A rain of ice',
    hint: 'Merge ice into a rocky world.',
    note: 'Earth’s oceans may have arrived aboard icy bodies from farther out.',
    test: (s) =>
      s.bodies.some((b) => b.kind === 'rocky' && b.mergers > 0 && b.material?.ice > b.mass * 0.02),
    rings: [],
    worlds: [
      [22, 28, 11, 'rock'],
      [35, 9, 3, 'ice'],
      [41, 18, 2, 'ice'],
      [27, 6, 2, 'ice'],
    ],
  },
  {
    id: 'comet',
    name: 'The long way round',
    hint: 'Keep a comet on a very stretched orbit for five years.',
    note: 'Comet Halley’s path is stretched further still. It is due back in 2061.',
    years: 5,
    test: (s) =>
      s.bodies.some((b) => {
        const orbit = b.id !== 0 && b.parent === null && s.orbit(b);
        return orbit?.bound && orbit.eccentricity > 0.8;
      }),
    rings: [[24, 24, 21, 8, -30]],
    worlds: [
      [38, 15, 5, 'star'],
      [9, 37, 2.6, 'ice'],
    ],
  },
  {
    id: 'counterflow',
    name: 'Against the current',
    hint: 'Keep calm worlds turning both ways for ten years.',
    note: 'Most planets turn with their star. A few orbit backwards, and nobody agrees why.',
    years: 10,
    test: (s) => {
      const turns = new Set();
      for (const b of s.bodies)
        if (isWorld(b) && b.parent === null && s.orbit(b)?.calm) turns.add(spinOf(b, s.bodies[0]));
      return turns.has(1) && turns.has(-1);
    },
    rings: [
      [24, 24, 11, 11],
      [24, 24, 19, 19],
    ],
    worlds: [
      [24, 24, 4, 'star'],
      [35, 24, 3, 'rock'],
      [5, 24, 3.4, 'ice'],
    ],
  },
  {
    id: 'hot-giant',
    name: 'A giant by the fire',
    hint: 'Hold a gas giant in a calm orbit within half an AU.',
    note: 'The first planet found around a Sun-like star was one of these, in 1995.',
    years: 5,
    test: (s) =>
      s.bodies.some((b) => {
        const orbit = b.kind === 'giant' && s.orbit(b);
        return orbit?.calm && axis(orbit) < 0.5;
      }),
    rings: [[17, 24, 17, 17]],
    worlds: [
      [15, 24, 8, 'star'],
      [34, 24, 7, 'giant'],
    ],
  },
  {
    id: 'moon',
    name: 'A companion',
    hint: 'Give a planet a moon and keep it for five years.',
    note: 'A moon must stay well inside its planet’s sphere of influence.',
    years: 5,
    test: (s) => s.status.moons >= 1,
    rings: [[24, 24, 17, 9, -20]],
    worlds: [
      [24, 24, 8, 'rock'],
      [40, 18, 2.6, 'dust'],
    ],
  },
  {
    id: 'moon-family',
    name: 'A court of moons',
    hint: 'Keep four moons around one planet for five years.',
    note: 'Galileo saw four lights beside Jupiter in 1610, and the sky stopped turning around us.',
    years: 5,
    test: (s) => Math.max(0, ...moonCounts(s).values()) >= 4,
    rings: [
      [24, 24, 13, 5],
      [24, 24, 17, 7],
      [24, 24, 21, 9],
    ],
    worlds: [
      [24, 24, 8, 'giant'],
      [11, 24, 1.8, 'amber'],
      [40, 26, 1.8, 'ice'],
      [6, 19, 1.8, 'rock'],
      [36, 31, 1.8, 'dust'],
    ],
  },
  {
    id: 'lost-moon',
    name: 'Off the leash',
    hint: 'Let a moon break free and orbit the star by itself.',
    note: 'Our own Moon recedes from us by almost four centimetres a year.',
    test: (s) =>
      s.bodies.some((b) => {
        return b.origin_parent !== null && b.parent === null && s.orbit(b)?.bound;
      }),
    rings: [[14, 32, 11, 6, -20]],
    worlds: [
      [14, 32, 7, 'rock'],
      [38, 11, 3, 'dust'],
    ],
  },
  {
    id: 'squeezed',
    name: 'Fire and water',
    hint: 'Give a gas giant a moon at about 88% speed, so its path is stretched.',
    note: 'Jupiter kneads Io until it erupts. Saturn does it to Enceladus, which sprays its sea into space.',
    years: 0.5,
    test: (s) => s.bodies.some((b) => squeeze(s, b, s.orbit(b)) >= ERUPTING),
    rings: [[24, 24, 20, 8, -18]],
    worlds: [
      [20, 26, 9, 'giant'],
      [41, 15, 3.4, 'amber'],
    ],
  },
  {
    id: 'ring',
    name: 'A ring where a moon was',
    hint: 'Give a planet a moon at half speed or less, and let it fall.',
    note: 'Saturn’s rings may be an icy moon that came too close. They are slowly raining down.',
    test: (s) => s.fresh.some((e) => e.kind === 'ring'),
    rings: [
      [24, 24, 21, 7, -18],
      [24, 24, 18, 5.6, -18],
      [24, 24, 15.5, 4.6, -18],
    ],
    worlds: [[24, 24, 9, 'rock']],
  },
  {
    id: 'resonance',
    name: 'Keeping time',
    hint: 'Lock two neighbors in a simple beat, such as two turns for one.',
    note: 'Pluto crosses Neptune’s path safely by keeping a rhythm of three to two.',
    test: (s) => s.resonances.some((r) => r.librating),
    rings: [
      [24, 24, 11, 11],
      [24, 24, 18, 18],
    ],
    worlds: [
      [24, 24, 4, 'star'],
      [35, 24, 3, 'amber'],
      [42, 24, 3.4, 'giant'],
    ],
  },
  {
    id: 'chain',
    name: 'A chain of bells',
    hint: 'Lock three worlds in one linked rhythm.',
    note: 'Io, Europa and Ganymede turn in step: four, two, one.',
    test: (s) => {
      const seen = new Set();
      for (const r of s.resonances) {
        if (!r.librating) continue;
        if (seen.has(r.inner) || seen.has(r.outer)) return true;
        seen.add(r.inner);
        seen.add(r.outer);
      }
      return false;
    },
    rings: [
      [24, 24, 9, 9],
      [24, 24, 14, 14],
      [24, 24, 21, 21],
    ],
    worlds: [
      [24, 24, 4, 'star'],
      [33, 24, 2.6, 'amber'],
      [38, 24, 2.8, 'ice'],
      [45, 24, 2.8, 'rock'],
    ],
  },
  {
    id: 'trojan',
    name: 'Sixty degrees ahead',
    hint: 'Two worlds on one orbit, a sixth of a turn apart, for twenty years.',
    note: 'Thousands of Trojan asteroids lead and follow Jupiter like this.',
    years: 20,
    test: trojans,
    rings: [[24, 24, 18, 18]],
    worlds: [
      [24, 24, 5, 'star'],
      [42, 24, 4.5, 'giant'],
      [33, 8.4, 2.6, 'rock'],
    ],
  },
  {
    id: 'orchestra',
    name: 'The full orchestra',
    hint: 'Keep eight worlds calm for twenty years.',
    note: 'Eight is also the number of planets in our own solar system.',
    years: 20,
    test: (s) => s.status.calm >= 8,
    rings: [
      [24, 24, 8, 8],
      [24, 24, 12, 12],
      [24, 24, 16, 16],
      [24, 24, 20, 20],
    ],
    worlds: [
      [24, 24, 3.5, 'star'],
      [32, 24, 1.6, 'rock'],
      [18, 18.7, 1.6, 'amber'],
      [24, 36, 2, 'green'],
      [36, 24, 1.8, 'rock'],
      [12.7, 12.7, 2.8, 'giant'],
      [30, 39, 2.4, 'amber'],
      [44, 24, 2, 'ice'],
      [7, 34.5, 2, 'ice'],
    ],
  },
  {
    id: 'second-sun',
    name: 'A second sun',
    hint: 'Keep a companion star in a calm orbit for ten years.',
    note: 'About half of all stars like ours have at least one companion.',
    years: 10,
    test: (s) => s.bodies.some((b) => b.kind === 'dwarf' && s.orbit(b)?.calm),
    rings: [[20, 24, 20, 9, -15]],
    worlds: [
      [17, 25, 7, 'star'],
      [39, 19, 4.5, 'red'],
    ],
  },
  {
    id: 'two-sunsets',
    name: 'Two sunsets',
    hint: 'Let a world circle both suns at once for ten years.',
    note: 'Kepler-16b does this. Stay well outside the pair, or it will throw you out.',
    years: 10,
    test: (s) =>
      s.bodies.some(
        (b) =>
          isWorld(b) &&
          b.kind !== 'dwarf' &&
          b.parent === null &&
          s.orbit(b)?.calm &&
          primary(b, s.bodies).pair,
      ),
    rings: [[24, 24, 20, 20]],
    worlds: [
      [20, 25, 6, 'star'],
      [30, 21, 4, 'red'],
      [38, 38, 3.4, 'green'],
    ],
  },
  {
    id: 'companion-court',
    name: 'The other sun’s children',
    hint: 'Give a companion star a planet of its own for five years.',
    note: 'Proxima, the nearest star to us, is a companion, and it has planets.',
    years: 5,
    test: (s) => {
      const hosts = moonCounts(s);
      return s.bodies.some((b) => b.kind === 'dwarf' && hosts.has(b.id));
    },
    rings: [[32, 26, 12, 7, -15]],
    worlds: [
      [8, 12, 5, 'star'],
      [32, 26, 6, 'red'],
      [43, 21, 2.6, 'ice'],
    ],
  },
  {
    id: 'flyby',
    name: 'A star passes by',
    hint: 'Send a passing star through a system you like.',
    note: 'In 1.3 million years the star Gliese 710 will cross the outskirts of our own system.',
    test: (s) => s.bodies.some((b) => b.kind === 'dwarf' && s.orbit(b)?.bound === false),
    rings: [
      [15, 30, 7, 7],
      [15, 30, 11, 11],
    ],
    worlds: [
      [15, 30, 4, 'star'],
      [37, 12, 5, 'red'],
      [26, 30, 2, 'rock'],
    ],
  },
  {
    id: 'ignition',
    name: 'Ignition',
    hint: 'Pile gas giants together until one of them lights.',
    note: 'Past thirteen Jupiters, deuterium begins to fuse. The world becomes a brown dwarf.',
    test: (s) => s.fresh.some((event) => ignited(event, s.bodies)),
    rings: [[24, 24, 15, 15]],
    worlds: [
      [24, 24, 11, 'red'],
      [8, 13, 5, 'giant'],
    ],
  },
  {
    id: 'ocean-moon',
    name: 'An ocean under a giant',
    hint: 'Put a giant in the green band, give it a moon, and wait for seas.',
    note: 'Giants outside our system often orbit in the warm zone. Nobody has yet found their moons.',
    test: (s) =>
      s.fresh.some(
        (e) =>
          e.kind === 'life' &&
          e.text.startsWith('Rain') &&
          s.bodies.some(
            (b) => b.id === e.body && s.bodies.some((h) => h.id === b.parent && h.kind === 'giant'),
          ),
      ),
    rings: [[21, 26, 20, 9, -20]],
    worlds: [
      [21, 26, 11, 'giant'],
      [39, 18, 4, 'green'],
    ],
  },
  {
    id: 'forests',
    name: 'Green shores',
    hint: 'Keep a garden calm for 15 years without a break.',
    note: 'Earth stood bare for four billion years before the first forests.',
    test: (s) => told(s, /^Forests/),
    band: [16, 22],
    rings: [[24, 24, 19, 19]],
    worlds: [
      [24, 24, 6, 'star'],
      [40, 14, 4.4, 'green'],
    ],
  },
  {
    id: 'cities',
    name: 'Lights at night',
    hint: 'Keep a garden calm for 40 years, then look at its night side.',
    note: 'City lights are one thing a large enough telescope might see from another star.',
    test: (s) => told(s, /^City/),
    rings: [],
    worlds: [
      [24, 24, 15, 'green'],
      [19, 20, 1.3, 'star'],
      [27, 17, 1, 'star'],
      [30, 26, 1.4, 'star'],
      [21, 30, 1.1, 'star'],
      [15, 26, 0.9, 'star'],
    ],
  },
  {
    id: 'extinction',
    name: 'The day the sky fell',
    hint: 'Strike a world that has seas or more with something heavy.',
    note: 'The rock that ended the dinosaurs was ten kilometers across. These are far larger.',
    test: (s) => told(s, /ended life/),
    rings: [],
    worlds: [
      [20, 28, 12, 'green'],
      [37, 11, 4, 'rock'],
      [31, 17, 1.4, 'dust'],
      [34, 19, 1.2, 'dust'],
    ],
  },
  {
    id: 'red-giant',
    name: 'Swallowed at sunset',
    hint: 'Let a sandbox star grow old with a world close by.',
    note: 'In five billion years the Sun will swell like this and take Mercury and Venus.',
    test: (s) => s.star_age && !isDark(s) && s.fresh.some((e) => e.kind === 'absorb'),
    rings: [],
    worlds: [
      [20, 26, 16, 'red'],
      [38, 15, 3, 'rock'],
    ],
  },
  {
    id: 'thaw',
    name: 'A late spring',
    hint: 'Let the light of a swelling star reach a calm ice world.',
    note: 'When the Sun is old, the frozen moons of Jupiter and Saturn may have oceans for a while.',
    test: (s) =>
      s.star_age &&
      s.star_age.stage !== 'dwarf' &&
      s.bodies.some((b) => b.kind === 'ice' && s.orbit(b)?.habitable),
    band: [17, 23],
    rings: [[24, 24, 20, 20]],
    worlds: [
      [24, 24, 11, 'red'],
      [40, 12, 3.6, 'ice'],
    ],
  },
  {
    id: 'nebula',
    name: 'The last breath of a star',
    hint: 'Let a star grow old and stay until only a white dwarf is left.',
    note: 'Early telescopes made these shells look like planets, so they are still called planetary nebulae.',
    test: (s) => s.star_age?.stage === 'dwarf',
    band: [15, 21],
    rings: [[24, 24, 21, 21]],
    worlds: [[24, 24, 2.4, 'ice']],
  },
  {
    id: 'second-dawn',
    name: 'Second dawn',
    hint: 'Fill the first seas beside a white dwarf. Its green band lies very close.',
    note: 'A white dwarf cools so slowly that a world beside it could stay warm for billions of years.',
    test: (s) => s.star_age?.stage === 'dwarf' && told(s, /^Rain/),
    rings: [[24, 24, 13, 13]],
    worlds: [
      [24, 24, 2.4, 'ice'],
      [35, 17, 4.4, 'green'],
    ],
  },
  {
    id: 'black-hole',
    name: 'Where a star was',
    hint: 'Let a sandbox star collapse, and watch what the worlds do.',
    note: 'If the Sun became a black hole tonight, Earth would freeze, but its year would stay the same.',
    test: (s) => isHole(s) && s.orbits.some(([, orbit]) => orbit.bound),
    rings: [
      [24, 24, 20, 8],
      [24, 24, 10.5, 10.5],
    ],
    worlds: [
      [24, 24, 9, 'dark'],
      [43, 21, 2.4, 'ice'],
    ],
  },
  {
    id: 'swallowed',
    name: 'Past the point of return',
    hint: 'Drop a world into a black hole.',
    note: 'Matter on its way in grows so hot that some black holes outshine whole galaxies.',
    test: (s) => isHole(s) && s.fresh.some((event) => event.kind === 'absorb'),
    band: [11, 17],
    rings: [],
    worlds: [
      [24, 24, 9, 'dark'],
      [35, 14, 3, 'amber'],
    ],
  },
  {
    id: 'lighthouse',
    name: 'A lighthouse in the wreck',
    hint: 'Let a sandbox star explode.',
    note: 'The first pulsar found kept time so well that its discoverers noted it down as LGM, for little green men.',
    test: (s) => isPulsar(s) && s.star_age.years > 0.5,
    rings: [[24, 24, 19, 17]],
    worlds: [
      [24, 24, 3, 'ice'],
      [9, 12, 2, 'amber'],
      [39, 36, 2, 'amber'],
    ],
  },
  {
    id: 'clinger',
    name: 'Held by a third',
    hint: 'Let a star explode while a world lingers at the far end of a long orbit.',
    note: 'The first planets ever found around another star circle a pulsar.',
    test: (s) =>
      isPulsar(s) &&
      s.star_age.years > 3 &&
      s.orbits.some(([, orbit]) => orbit.bound && orbit.eccentricity < 1),
    rings: [[26, 24, 19, 9]],
    worlds: [
      [14, 24, 3, 'ice'],
      [44, 26, 3.4, 'green'],
    ],
  },
  {
    id: 'survivor',
    name: 'The last world',
    hint: 'Lose five bodies or more, until a single planet remains.',
    note: 'Young systems are crowded. Quiet ones are what the crowding left behind.',
    test: (s) =>
      s.status.planets === 1 &&
      s.bodies.filter((b) => b.id !== 0).length === 1 &&
      s.status.collisions + s.status.ejections + s.status.absorbed >= 5,
    rings: [[24, 24, 17, 17]],
    worlds: [
      [24, 24, 5, 'star'],
      [36, 12, 3.6, 'rock'],
    ],
  },
  {
    id: 'overhead',
    name: 'Something enormous overhead',
    hint: 'Stand on a moon of a giant and look up at it.',
    note: 'From Europa, Jupiter looks about 24 times as wide as our Moon does to us.',
    sight: ({ here, state, sky }) =>
      sky.bodies.some(
        ({ id, view }) =>
          id === here?.parent &&
          view[1] > 0.1 &&
          state.bodies.some((b) => b.id === id && b.kind === 'giant'),
      ),
    ground: true,
    rings: [],
    worlds: [[27, 17, 13, 'giant']],
  },
  {
    id: 'earthrise',
    name: 'Home, from outside',
    hint: 'Stand on a moon and look up at a planet with seas.',
    note: 'The crew of Apollo 8 went to photograph the Moon. Their most famous picture is of the Earth.',
    sight: ({ here, state, sky }) =>
      here?.parent > 0 &&
      lifeStage(lifeYears(state, here.parent)) > 0 &&
      sky.bodies.some(({ id, view }) => id === here.parent && view[1] > 0.1),
    ground: true,
    rings: [],
    worlds: [
      [29, 17, 10, 'blue'],
      [9, 9, 1.4, 'star'],
    ],
  },
  {
    id: 'comet-ride',
    name: 'Riding a comet',
    hint: 'Stand on a comet while it boils beside the star.',
    note: 'In 2014 a small lander named Philae touched down on a comet, bounced twice, and stayed.',
    sight: ({ here, state }) => {
      const path = here && state.orbits.find(([id]) => id === here.id)?.[1];
      return path && isComet(here, path) && cometActivity(here, path, path.distance) > 0.5;
    },
    ground: true,
    rings: [],
    worlds: [
      [36, 11, 5, 'star'],
      [14, 26, 1.6, 'ice'],
      [17, 20, 1.2, 'ice'],
      [21, 25, 1, 'ice'],
    ],
  },
  {
    id: 'totality',
    name: 'Night at noon',
    hint: 'Stand on a moon until its planet hides the whole star.',
    note: 'Our Moon covers the Sun exactly. It is drifting away, so this will not last forever.',
    sight: ({ here, sky }) => here && sky.sun[1] > 0.1 && sky.shade > 0.98,
    ground: true,
    rings: [[24, 20, 13, 13]],
    worlds: [
      [24, 20, 12.4, 'star'],
      [24, 20, 11.4, 'dark'],
    ],
  },
  {
    id: 'two-shadows',
    name: 'Two shadows',
    hint: 'Stand on a world while both of its suns are up.',
    note: 'With two suns of different colors, each shadow is lit by the other sun.',
    sight: ({ here, sky }) =>
      here &&
      sky.sun[1] > 0.1 &&
      sky.bodies.some(({ kind, view }) => kind === 'dwarf' && view[1] > 0.1),
    ground: true,
    rings: [],
    worlds: [
      [17, 14, 6, 'star'],
      [34, 20, 4, 'red'],
    ],
  },
  {
    id: 'red-sky',
    name: 'The old sun',
    hint: 'Stand on a world while its star is a red giant.',
    note: 'At its largest, our own Sun may reach about as far as Earth’s orbit.',
    sight: ({ here, state, sky }) =>
      here &&
      state.star_age?.stage === 'giant' &&
      state.star_age.progress > 0.5 &&
      sky.sun[1] > 0.1,
    ground: true,
    rings: [],
    worlds: [[24, 22, 17, 'red']],
  },
  {
    id: 'arch',
    name: 'The arch',
    hint: 'Stand on a rocky world that wears a ring.',
    note: 'Seen from its own planet, a ring never sets. At night the planet’s shadow bites into it.',
    sight: ({ here, id, state }) =>
      here && here.kind !== 'giant' && state.rings?.some((ring) => ring.id === id),
    rings: [
      [24, 38, 20, 22],
      [24, 38, 17, 18.5],
      [24, 38, 14.5, 15.5],
    ],
    ground: true,
    worlds: [[9, 9, 2.4, 'star']],
  },
  {
    id: 'aurora',
    name: 'Curtains of light',
    hint: 'Stand on a world with seas and stay until the middle of the night.',
    note: 'The wind of a star makes the air glow. Oxygen gives the green, about 100 kilometers up.',
    sight: ({ here, state, sky }) =>
      here &&
      here.kind !== 'giant' &&
      lifeStage(lifeYears(state, here.id)) > 0 &&
      sky.sun[1] < -0.45,
    ground: true,
    rings: [
      [16, 16, 5, 13],
      [24, 14, 5, 13],
      [32, 17, 5, 13],
    ],
    worlds: [[41, 8, 1.4, 'star']],
  },
  {
    id: 'last-look',
    name: 'The last thing anyone saw',
    hint: 'Be standing on a world when it is destroyed.',
    note: 'You have about as long as it takes the thing in the sky to stop looking small.',
    sight: (view) => !view.here && struck(view),
    ground: true,
    rings: [],
    worlds: [
      [30, 15, 11, 'amber'],
      [12, 9, 1.4, 'star'],
      [10, 24, 1.1, 'star'],
    ],
  },
];
const IDS = new Set(PHENOMENA.map((p) => p.id));
export const normalizeSeen = (value) =>
  Array.isArray(value) && value.length <= 256
    ? [...new Set(value)].filter((id) => IDS.has(id))
    : [];

export class FieldGuide {
  constructor() {
    this.generation = null;
    this.tick = 0;
    this.lastEvent = 0;
    this.since = new Map();
  }
  // Returns phenomena seen for the first time. Only time that passes in front of the
  // player counts: a loaded, rewound or edited run starts its observations afresh.
  observe(state, seen) {
    const last = state.events.at(-1)?.id ?? 0;
    if (state.generation !== this.generation || state.tick < this.tick || state.busy) {
      this.generation = state.generation;
      this.tick = state.tick;
      this.lastEvent = last;
      this.since.clear();
      return [];
    }
    if (state.tick === this.tick) return [];
    const orbits = new Map([...state.orbits, ...(state.moon_orbits || [])]),
      view = {
        ...state,
        orbit: (body) => orbits.get(body.id),
        fresh: state.events.filter((event) => event.id > this.lastEvent),
      },
      found = [];
    for (const item of PHENOMENA) {
      if (item.sight || seen.includes(item.id)) continue;
      if (!item.test(view)) this.since.delete(item.id);
      else {
        if (!this.since.has(item.id)) this.since.set(item.id, this.tick);
        if (state.tick - this.since.get(item.id) >= (item.years || 0) * TICKS) found.push(item);
      }
    }
    this.tick = state.tick;
    this.lastEvent = last;
    return found;
  }
  // The same for what is in the sky over world `id`, seen from its ground.
  look(state, id, sky, seen) {
    const view = { state, id, sky, here: state.bodies.find((b) => b.id === id) };
    return PHENOMENA.filter((item) => item.sight?.(view) && !seen.includes(item.id));
  }
}
