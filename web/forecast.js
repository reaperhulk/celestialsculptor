// Live launch forecasts: the engine runs the draft ahead on a scratch copy.
// One request flies at a time and only the newest draft is answered.
const years = (value) =>
  value < 1 ? `${Math.max(1, Math.round(value * 12))} months` : `${value.toFixed(1)} years`;

export function launchCommandFor(draft) {
  const { kind, mass, radius, angle, speed, radial = 0 } = draft,
    base = { kind, mass, radius, angle, speed };
  return radial ? { type: 'launch_vector', ...base, radial } : { type: 'launch_mass', ...base };
}
export function forecastText({ fate, other, years: time, habitable, lost }) {
  const losses = (lost || []).filter((id) => id !== other);
  const warning = losses.length
    ? ` World${losses.length === 1 ? '' : 's'} ${losses.join(', ')} would be lost.`
    : '';
  const outcome =
    fate === 'star'
      ? `falls into the star in ${years(time)}.`
      : fate === 'contact'
        ? `meets ${other == null ? 'another body' : `World ${other}`} in ${years(time)}.`
        : fate === 'escape'
          ? 'leaves the system.'
          : fate === 'calm'
            ? habitable
              ? `calm and inside the green band for ${years(time)}.`
              : `calm for at least ${years(time)}.`
            : `stays bound for ${years(time)}, but never settles.`;
  return `Forecast · ${outcome}${warning}`;
}
export const forecastTone = ({ fate, lost }) =>
  lost?.length || fate === 'star' || fate === 'contact'
    ? 'danger'
    : fate === 'calm'
      ? 'good'
      : 'warn';

export class Forecaster {
  constructor(request, show) {
    this.request = request;
    this.show = show;
    this.busy = false;
    this.next = null;
    this.key = null;
  }
  // `epoch` names the world the draft would enter, so an edit elsewhere refreshes it.
  update(command, epoch) {
    const key = command ? `${epoch}:${JSON.stringify(command)}` : null;
    if (key === this.key) return;
    this.key = key;
    this.next = command;
    if (!command) this.show(null);
    else void this.run();
  }
  async run() {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.next) {
        const command = this.next,
          key = this.key;
        this.next = null;
        let forecast = null;
        try {
          forecast = await this.request(command);
        } catch {
          // Crowded, locked or unaffordable: the two-body preview still stands.
        }
        if (key === this.key) this.show(forecast);
      }
    } finally {
      this.busy = false;
    }
  }
}
