// Small drawings of systems, on a 48-unit square: rings are [cx, cy, rx, ry, turn] and
// worlds are [cx, cy, r, color]. The field guide, the atlas and the starting points share them.
const SVG = 'http://www.w3.org/2000/svg';
export function systemIcon({ rings, worlds, band = null, arrows = [], ground = false }) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'system-icon');
  const add = (tag, attributes, className) => {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.setAttribute('class', className);
    svg.append(node);
  };
  // The habitable band, as a wide pale stroke between its two edges.
  if (band)
    add(
      'circle',
      { cx: 24, cy: 24, r: (band[0] + band[1]) / 2, 'stroke-width': band[1] - band[0] },
      'band',
    );
  for (const [cx, cy, rx, ry, turn = 0] of rings)
    add('ellipse', { cx, cy, rx, ry, transform: `rotate(${turn} ${cx} ${cy})` }, 'ring');
  // Arrowheads on a ring: radius, where, and which way round.
  for (const [r, degrees, way] of arrows)
    add(
      'path',
      {
        d: 'M-2.6 -2.4 L2.2 0 L-2.6 2.4',
        transform: `rotate(${-degrees} 24 24) translate(${24 + r} 24) rotate(${way > 0 ? -90 : 90})`,
      },
      'arrow',
    );
  for (const [cx, cy, r, color] of worlds) add('circle', { cx, cy, r }, `body-${color}`);
  // For sights seen while standing somewhere: the ground, in front of everything.
  if (ground) add('path', { d: 'M0 39 Q24 32 48 39 V48 H0 Z' }, 'body-rock');
  return svg;
}

const C = 24;
const around = (count) =>
  Array.from({ length: count }, (_, i) => {
    const angle = i * 2.4 + 0.4,
      reach = 15 + ((i * 7) % 5);
    return [C + reach * Math.cos(angle), C + reach * Math.sin(angle), 1.3, 'dust'];
  });
const circle = (r) => [C, C, r, r];
const at = (r, degrees, size, color) => [
  C + r * Math.cos((degrees * Math.PI) / 180),
  C - r * Math.sin((degrees * Math.PI) / 180),
  size,
  color,
];
const sun = (size = 5) => [C, C, size, 'star'];
// One for each challenge, in order.
export const MISSION_ICONS = [
  { rings: [circle(16)], worlds: [sun(), at(16, 40, 3.6, 'rock')] },
  { rings: [circle(16)], worlds: [sun(), at(16, 320, 4, 'green')], band: [12, 20] },
  {
    rings: [circle(9), circle(13), circle(20)],
    worlds: [sun(4), at(9, 200, 2.2, 'rock'), at(13, 80, 2.4, 'ice'), at(20, 330, 5, 'giant')],
  },
  { rings: [circle(18)], worlds: [sun(4), ...around(16), at(17, 60, 3.4, 'rock')] },
  {
    rings: [circle(9)],
    worlds: [sun(4), at(9, 130, 2.6, 'green'), ...around(12), at(17, 20, 3.2, 'rock')],
  },
  {
    rings: [circle(10), circle(20)],
    worlds: [
      sun(4),
      ...around(9).map(([x, y, r, c]) => [C + (x - C) * 0.6, C + (y - C) * 0.6, r, c]),
      at(20, 45, 5, 'giant'),
    ],
  },
  {
    rings: [circle(15), [30, 10, 22, 6, -38]],
    worlds: [sun(4), at(15, 60, 4.6, 'giant'), at(24, 28, 2.4, 'rock')],
  },
  {
    rings: [
      [C, C, 13, 6, -15],
      [C, C, 20, 9.5, -15],
    ],
    worlds: [sun(0.01), [C, C, 7, 'giant'], [36.2, 21.4, 2.2, 'rock'], [6.6, 31, 2.4, 'ice']],
  },
  {
    rings: [circle(11), circle(17.5)],
    worlds: [sun(4), at(11, 90, 3, 'amber'), at(17.5, 90, 3.4, 'giant')],
  },
  {
    rings: [circle(8), circle(13), circle(19)],
    worlds: [sun(4), at(8, 20, 2.2, 'rock'), at(13, 150, 3, 'green'), at(19, 265, 4.4, 'giant')],
  },
  {
    rings: [circle(13), circle(18)],
    worlds: [sun(), at(13, 30, 3.2, 'green'), at(18, 205, 3.2, 'green')],
    band: [10.5, 20.5],
  },
  {
    rings: [circle(8), circle(17), circle(21)],
    worlds: [sun(4), at(8, 210, 2.8, 'red'), at(17, 40, 3, 'ice'), at(21, 160, 3, 'ice')],
  },
  {
    rings: [circle(18)],
    worlds: [sun(), at(18, 0, 4.6, 'giant'), at(18, 60, 2.8, 'amber')],
  },
  {
    rings: [
      [C, C, 12, 12],
      [C, C, 19, 19],
    ],
    worlds: [[C, C, 7, 'giant'], at(12, 140, 2.4, 'rock'), at(19, 320, 2.6, 'ice')],
    arrows: [
      [12, 90, 1],
      [19, 270, -1],
    ],
  },
  {
    rings: [circle(12), circle(20)],
    worlds: [
      sun(3.6),
      at(12, 150, 3.6, 'giant'),
      at(16.5, 145, 1.5, 'dust'),
      at(20, 330, 4.2, 'giant'),
      at(15, 325, 1.5, 'ice'),
    ],
  },
  {
    rings: [circle(8), circle(11), circle(15), circle(18.5), circle(21.5)],
    worlds: [
      sun(3.4),
      at(8, 40, 2, 'green'),
      at(11, 200, 2, 'green'),
      at(15, 300, 3.6, 'giant'),
      at(18.6, 290, 1.2, 'dust'),
      at(18.5, 100, 2, 'ice'),
      at(21.5, 170, 2, 'ice'),
    ],
  },
];
const COLORS = { rocky: 'rock', ice: 'ice', giant: 'giant', dust: 'dust', dwarf: 'red' };
const SIZES = { rocky: 2.4, ice: 2.4, giant: 4, dust: 1.3, dwarf: 4 };
// Draws what a starting point places, so its picture can never disagree with it.
export function setupIcon({ commands, config }) {
  const launched = [],
    rings = [],
    worlds = [];
  let id = 0;
  for (const command of commands)
    if (command.type.startsWith('launch')) launched.push({ ...command, id: ++id });
  const primary = launched.filter((c) => c.parent === undefined),
    disks = commands.filter((c) => c.type === 'seed_disk'),
    far = Math.max(
      1,
      ...primary.map((c) => c.radius),
      ...disks.map((d) => d.radius + d.spread / 2),
    ),
    // Square roots keep close worlds apart without pushing far ones off the page.
    place = (radius) => 6.5 + 14 * Math.sqrt(radius / far),
    degrees = (angle) => (angle * 180) / Math.PI;
  // A moon family is drawn by the generator, so borrow the picture of one.
  if (!commands.length) return MISSION_ICONS[7];
  const hole = commands.some((c) => c.type === 'collapse');
  if (hole) worlds.push([C, C, 5, 'amber']);
  // Threads of an explosion, thrown out all around a small blue spark.
  const burst = commands.some((c) => c.type === 'explode');
  if (burst)
    for (let i = 0; i < 26; i++)
      worlds.push(at(8 + 11 * ((i * 0.618) % 1), i * 137.5, 1.1, 'amber'));
  worlds.push([
    C,
    C,
    burst ? 2.2 : 3.6 * Math.cbrt(config.star_mass),
    hole
      ? 'dark'
      : burst
        ? 'ice'
        : config.star_mass < 0.85
          ? 'red'
          : config.star_mass > 1.2
            ? 'blue'
            : 'star',
  ]);
  for (const disk of disks)
    for (let i = 0; i < 22; i++)
      worlds.push(
        at(place(disk.radius + disk.spread * (((i * 0.618) % 1) - 0.5)), i * 137.5, 1.1, 'dust'),
      );
  for (const c of primary) {
    const r = place(c.radius),
      moons = launched.filter((m) => m.parent === c.id),
      [x, y] = at(r, degrees(c.angle), 0, '');
    // A stretched or falling path is not a circle; leave its ring out.
    if (Math.abs(Math.abs(c.speed ?? 1) - 1) < 0.08) rings.push(circle(r));
    worlds.push([x, y, SIZES[c.kind], COLORS[c.kind]]);
    moons.forEach((moon, i) => {
      const reach = SIZES[c.kind] + 2.2 + i * 1.8;
      worlds.push([
        x + reach * Math.cos(moon.angle),
        y - reach * Math.sin(moon.angle),
        0.95,
        COLORS[moon.kind],
      ]);
    });
  }
  return { rings, worlds };
}
// What a contract asks for, read from its own words.
export function contractIcon({ brief }, danger = null) {
  if (danger === 'exodus')
    return {
      band: [17, 22],
      rings: [circle(12), circle(19.5)],
      worlds: [sun(9.5), at(12, 215, 1.8, 'dust'), at(19.5, 40, 3.6, 'green')].map((w, i) =>
        i ? w : [...w.slice(0, 3), 'red'],
      ),
    };
  if (danger === 'breakaway')
    return {
      rings: [[30, 24, 14, 7, 0], circle(7.5)],
      worlds: [
        [C, C, 6.4, 'amber'],
        [C, C, 5, 'dark'],
        [40.5, 27, 1.8, 'ice'],
      ],
    };
  if (danger === 'tour')
    return {
      rings: [circle(9), circle(14), circle(20), [27, 27, 16, 9, -40]],
      worlds: [
        sun(3.6),
        at(9, 200, 2.4, 'green'),
        at(14, 40, 2.6, 'amber'),
        at(20, 300, 3.6, 'giant'),
        [37.5, 14, 1.4, 'ice'],
      ],
    };
  if (danger)
    return {
      rings: [circle(13), [34, 16, 22, 5, -32]],
      worlds: [sun(4), at(13, 215, 3.6, 'green'), [41, 11, 3, 'red'], [31, 40, 2.2, 'red']],
    };
  const asks = [
      [/inside 0\.7 AU/, 8, 2.4, 'red'],
      [/garden/, 12, 3, 'green'],
      [/clockwise/, 15, 2.4, 'amber'],
      [/giant/, 17.5, 4, 'giant'],
      [/ice world/, 21, 2.6, 'ice'],
      [/around two suns/i, 5.5, 2.6, 'red'],
      [/beside a second sun/i, 21, 3.6, 'red'],
    ].filter(([pattern]) => pattern.test(brief)),
    comet = /comet/.test(brief),
    giant = asks.findIndex(([pattern]) => pattern.test('giant')),
    trojan = /own orbit/.test(brief);
  return {
    rings: [...asks.map(([, r]) => circle(r)), ...(comet ? [[17, 24, 14, 5, 0]] : [])],
    worlds: [
      sun(4),
      ...asks.map(([, r, size, color], i) => at(r, 35 + i * 128, size, color)),
      ...(comet ? [[4, 24, 1.8, 'ice']] : []),
      ...(trojan ? [at(17.5, 95 + giant * 128, 2.2, 'amber')] : []),
    ],
  };
}
