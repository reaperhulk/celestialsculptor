import { primary } from './geometry.js';
import { portrait } from './faces.js';
import { isComet } from './effects.js';
import { lifeReading } from './life.js';
import { isProbe, label } from './names.js';
import { heatMass, isHole, isPulsar, starName } from './old-star.js';
import { scorch, strongestPerturber, worldType } from './appearance.js';
import { ERUPTING, squeeze } from './tides.js';
import { laneReading, orbitReading, spinReading, quantity } from './readings.js';

const setText = (node, text) => {
  if (node.textContent !== text) node.textContent = text;
};
const pathOf = (state, body) => state.orbits.find(([id]) => id === body.id)?.[1];
// Its looks. A world in the green band has seas, and one without a star has frozen over.
function view(state, body) {
  const orbit = pathOf(state, body);
  if (isProbe(body.id) || orbit?.habitable) return '';
  if (isComet(body, orbit)) return '\nA mountain of dirty ice';
  if (squeeze(state, body) >= ERUPTING)
    return body.kind === 'ice'
      ? `\nIts giant kneads it: water breaks through the ice`
      : `\nIts giant kneads it: volcanoes everywhere`;
  if (isHole(state) || isPulsar(state)) return '';
  const star = state.bodies[0],
    words = portrait(
      body,
      scorch(
        Math.hypot(body.pos.x - star.pos.x, body.pos.y - star.pos.y),
        heatMass(state.status.zone_inner),
      ),
    );
  return words && `\n${words}`;
}
export class Inspector {
  constructor(root) {
    const make = (tag, className) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      return node;
    };
    const label = make('span', 'eyebrow');
    label.textContent = 'BODY STATISTICS';
    this.summary = make('p', 'body-summary');
    this.rotation = make('p', 'body-rotation');
    this.orbitStatus = make('p', 'body-orbit');
    this.orbitStatus.style.whiteSpace = 'pre-line';
    this.details = make('details');
    const title = make('summary');
    title.textContent = 'Orbit, size & composition';
    this.orbit = make('p');
    this.orbit.style.whiteSpace = 'pre-line';
    this.material = make('p');
    this.pull = make('p', 'gravity-reading');
    this.details.append(title, this.orbit, this.material, this.pull);
    root.replaceChildren(label, this.summary, this.rotation, this.orbitStatus, this.details);
  }
  update(state, body) {
    this.rotation.hidden = !body;
    this.details.hidden = !body;
    this.orbitStatus.hidden = !body || body.id === 0;
    if (!body) {
      setText(this.summary, 'Select a world in the view or body list.');
      return;
    }
    setText(
      this.summary,
      body.id === 0
        ? `${starName(state)} · ${quantity(body.mass)} solar mass${quantity(body.mass) === '1' ? '' : 'es'}`
        : `${label(body.id)}${isProbe(body.id) ? '' : ` · ${isComet(body, pathOf(state, body)) ? 'comet' : worldType(body.kind, body.mass)}`}${body.parent !== null ? ` · Moon of ${label(body.parent)}` : ''}\nMass: ${quantity(body.mass / 3.003e-6)} Earth mass${quantity(body.mass / 3.003e-6) === '1' ? '' : 'es'}${view(state, body)}`,
    );
    setText(
      this.rotation,
      spinReading(
        body,
        state.bodies.find((b) => b.id === (body.parent ?? 0)),
      ),
    );
    // A pulsar turns far too fast for the reading, and its own line says so.
    if (body.id === 0 && isPulsar(state)) this.rotation.hidden = true;
    this.material.hidden = body.id === 0;
    this.pull.hidden = true;
    if (body.id === 0) {
      setText(
        this.orbit,
        isHole(state)
          ? 'It pulls exactly as hard as the star did. There is no warm band around it.'
          : isPulsar(state)
            ? 'It is a city wide, spins many times a second, and holds a third of the mass the star had. There is no warm band around it.'
            : `The potential habitable zone spans ${state.status.zone_inner.toFixed(2)}–${state.status.zone_outer.toFixed(2)} AU.`,
      );
      return;
    }
    const moonOrbit = state.moon_orbits?.find(([id]) => id === body.id)?.[1],
      orbit = moonOrbit || state.orbits.find(([id]) => id === body.id)?.[1];
    // Large systems report orbits for a sampled set; a newly selected world's orbit
    // arrives with the next engine update, so the reading must not assume it.
    if (orbit) {
      const lane =
        orbit.calm && !moonOrbit && laneReading(body.pos, body.mass, state.bodies, body.id);
      const life = lifeReading(state, body.id, orbit.habitable);
      setText(
        this.orbitStatus,
        `${orbit.habitable ? 'Potentially habitable' : orbit.calm ? 'Calm orbit' : orbit.bound ? 'Eccentric orbit' : 'Escaping'} · e = ${quantity(orbit.eccentricity)}${lane ? `\nShares an orbit · ${lane}` : ''}${life ? `\n${life}` : ''}`,
      );
      setText(
        this.orbit,
        orbitReading(
          body,
          orbit,
          moonOrbit ? state.bodies.find((b) => b.id === body.parent) : primary(body, state.bodies),
        ),
      );
    } else {
      setText(this.orbitStatus, 'Orbit reading pending');
      setText(
        this.orbit,
        `${label(body.id)} · ${worldType(body.kind, body.mass)}\n${quantity(body.mass / 3.003e-6)} Earth masses\nOrbit details arrive with the next update.`,
      );
    }
    setText(
      this.material,
      `Contact radius: ${quantity(body.radius)} AU. Material: ${(((body.material?.ice || 0) / body.mass) * 100).toFixed(0)}% ice, ${(((body.material?.gas || 0) / body.mass) * 100).toFixed(0)}% gas.`,
    );
    const source = strongestPerturber(body, state.bodies, 0.0001);
    if (source) {
      this.pull.hidden = false;
      setText(
        this.pull,
        `Strongest neighbor: ${label(source.body.id)} · ${(source.ratio * 100).toFixed(source.ratio < 0.01 ? 2 : 1)}% of the star's pull. The blue outline is this world's current orbit; neighbors can bend it.`,
      );
    }
  }
}
