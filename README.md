# Celestial Sculptor

A browser orbital laboratory and sixteen-challenge campaign. Sculpt initial conditions,
run the universe, and discover what survives. Rust runs the physics and game rules;
WebAssembly runs in a dedicated worker; WebGL 2 presents a tiltable orbital plane.

After the first visit the game also opens without a network, and a browser can install it as an app.

## Product direction

Grounded but forgiving physics, challenges plus an unrestricted sandbox, desktop
and touch controls. Solar-system formation is compressed into playable experiments.
Gravity is real N-body gravity; contact radii are deliberately enlarged, collisions
can merge, graze or disrupt into bounded remnants, and the habitable zone is a simplified potential-life indicator.
No claim of geological, atmospheric, or biological simulation.

## Core contract

`celestial-sim` has no browser, renderer, wall clock, or OS randomness. Every action
goes through `World::apply`, including those used by the UI and scenario tests.
World time advances by 1/512 year per tick using four fixed leapfrog substeps, sixteen after moon creation, or thirty-two
after applying disk migration. Systems of 512 or more bodies use a Wisdom–Holman splitting in democratic heliocentric
coordinates, as in WHFast, MERCURIUS and TRACE: every body follows its exact Kepler orbit about the star, and body–body
forces are kicks. Each body–body pair is split at a cutoff scaled to its Hill radius (dust uses a small fixed one): the
far part is summed by the mutual tree once per four ticks, and the near part, a few pairs such as a moon and its host,
dust passing a giant or two grains passing each other, is integrated at thirty-two fine steps per tick inside the Kepler
drift. These choices are independent of frame rate.
The star responds to gravity. Current collisions conserve mass, material, linear momentum and angular momentum
(unresolved spin stores angular momentum outside the resolved trajectories).
Escape and disk-transfer ledgers support conservation checks between player edits.
See [the collision model](docs/COLLISIONS.md) for its calibrated regimes and limits.

Seed + current physics identifier + configuration + tick-stamped commands reproduce a run.
Only the current replay format is supported; the game has one physics implementation. Exact
replays are guaranteed within the same executable/toolchain; native/WASM parity
uses numerical tolerances, not a promise of bit-identical chaotic trajectories.
Mission conditions and continuous hold timers are evaluated in Rust. The renderer
cannot complete a mission. All dimensions use AU, years, and solar masses internally.

## Play

[Open Celestial Sculptor](https://langui.sh/celestialsculptor/). Start with the first
challenge or open the sandbox and choose a starting point. Place a world at 1 AU
and 100% speed, then Run. Select worlds to inspect their entire orbit. Later tools
include debris disks and budgeted orbital burns. Drag pans; pinch or scroll zooms
around the pointer. Double tap a body to follow it; Fit shows the system; Place
switches to setting a launch position. F fits and WASD pans. Rewind restores the initial setup;
Undo removes the latest edit and reconstructs the experiment.

Use the ✦ generator for seeded quiet systems, chaotic neighbors, accretion nurseries,
moon families, or a migrating pair that can enter resonance. Select a planet to add
a prograde or retrograde moon. Orbital direction and axial spin are independent.
The resonance panel explains the observation, eccentricity and reversal evidence
used for supported prograde resonances. Axial rotation has separate signed controls
and period readings. Watch this orbit follows a body at a readable playback speed.
Try **Two sunsets** or **A second sun** for a system with a companion star, or choose
**Companion star** under World type and place one yourself. Try
**Clockwork moons** to watch a satellite pair develop a 2:1 rhythm. Moon phase
and speed are editable, so the starting points can become your own experiments.

[Open with device FPS enabled](https://langui.sh/celestialsculptor/?fps=1), or enable
**View → FPS and frame timing**. The overlay reports rendered FPS, p95 frame interval,
draw CPU time and simulation throughput. High quality targets 60 fps while running;
paused scenes use 30 fps, and Battery saver caps rendering at 30. Actual iPhone/iPad
frame rates must be measured on those devices; CI browser timings are not a substitute.

The WASM engine uses double-precision SIMD (Safari 16.4+ or current Chrome,
Edge and Firefox). See the [scaling plan](docs/SCALING.md) for measured improvements,
the scalar comparison command, and the roadmap beyond 8,192 sandbox bodies
(campaigns retain their 64-body cap).

For sustained hardware measurements, use **View → Device performance test**.
It preserves your experiment, prepares a stress scenario and records five active
minutes with portable frame/tick reports. See [the device protocol](docs/DEVICE_PERFORMANCE.md).

Use **Experiment notebook & timeline** in Sculpt & inspect to save named checkpoints,
review an earlier time, fork a saved run and compare outcomes. Running or editing
from a reviewed time automatically saves the original before starting a branch.
Use Observe for orbital histories and before/after encounters. Compare two saved
runs at any shared recorded age, including their changed conditions and impact
outcomes. Individual body comparisons include orbit overlays, common-scale histories
and retained ancestry evidence. **Vary one condition** runs up to three seeded
variants at the same age. Named checkpoints also maintain a bounded restart cache
for faster local restoration; command exports remain portable. Challenge hints and comparative lessons lead directly to playable setups;
optional Economy and Restraint medals reward deliberate solutions.

See [long-run qualification](docs/LONG_RUN_QUALIFICATION.md) for accuracy budgets,
600-year release gates, detailed history limits and checkpoint provenance.
The [algorithm literature and experiments](docs/ALGORITHM_RESEARCH.md) explain
which performance candidates remain experimental.

## Build and verify

Install Node 22 or newer and Rust through rustup. The repository pins Rust 1.90.0
and its WASM target. Install the matching binding generator and dependencies:

```sh
cargo install wasm-bindgen-cli --version "$(node scripts/bindgen-version.mjs)" --locked
npm ci --ignore-scripts
npm run verify
npm run serve
```

Open `http://localhost:4173/celestialsculptor/`. The complete `verify` command runs
Rust and JavaScript formatting and lint checks, native physics and campaign tests,
a release WASM build, artifact checks, and Node tests of the actual WASM engine.
It needs no browser or GPU.
The same 120 generated-system cases run natively and in WASM, with measured
outcomes and mass/momentum/angular checks. Use `npm run bench` for an informational
performance report. See
[CONTRIBUTING.md](CONTRIBUTING.md) for browser tests and publishing.

To reproduce a downloaded experiment, backup or bug report:

```sh
cargo run --release --locked -p celestial-sim --bin sculptor -- replay celestial-experiment.json
cargo run --release --locked -p celestial-sim --bin sculptor -- sweep > sweep-results.json
```

[DESIGN.md](DESIGN.md) records architecture and scientific limits;
[the iteration log](docs/ITERATIONS.md) keeps every review iteration.
[The ten development cycles](docs/DEVELOPMENT_CYCLES.md) group the latest review
lists and delivery evidence separately from individual commits.

Project source is available under the [MIT license](LICENSE).

## Challenge progression

The atlas tracks 16 discoveries across five chapters. Finishing the original
ten opens Deep space. Keep two gardens alive, separate hot and frozen worlds,
then fly a companion in formation with a giant. Master systems adds opposing
moon orbits, two independent satellite families and a six-world finale.
Check the field notes for progressively more specific hints. Replay missions
to earn Economy, Restraint and Swift separately. The collection holds 48 medals.
Existing profiles keep their discoveries and medals.

Three discoveries open contracts: an endless ladder of generated missions with
their own star, budget and medals, plus one for each calendar day that is the
same for everyone. Every contract is planned around a known stable layout, so
each has at least one solution. Completed contracts travel with profile exports.

The line beside **Run** is time already lived through. Drag it back to any moment and press
Run, or change something, to go another way from there. Faint rings then show where every
world was the last time.
After a strike, **Watch it again** shows it once more, slowly and from close up.

Twelve breakaways start with a probe caught by a black hole. A few burns have to get it
out, and they do the most at the lowest point of its orbit. **Run to the lowest point** stops
there exactly. Tests win all twelve with every medal.

Forty rescues open at the same time. A living world is already in orbit and one to
four intruders are falling toward it. Select one, point at a burn to see where it
would lead, and push it off course before it lands. Tests win all forty.

The long watch has no end: intruders keep coming, a little faster each year, and matter
for burns trickles in. The score is how many years the lights stay on. A new sky begins
each Monday, the same for everyone.

Twelve exoduses put a living world beside a dying star. As the star swells the green band
moves out, and burns must carry the world along with it for twenty years, until its ships
can leave. Tests lose every one by waiting and win every one with care.

Sixteen grand tours send a small probe from your home world past every other world in the
system. Aim it, let the worlds move until the forecast lines up, launch, and correct the
flight with burns. Some launchers are too weak to reach the far worlds without a push from
a giant. Each world passed sends back a postcard. Tests fly every tour.

In open exploration the star can grow old too: it becomes a red giant, sheds a glowing
nebula and leaves a white dwarf with a small warm band of its own.

There, bring life to a world in the green band, or select one to throw a comet, a world or a
giant at it, or
send in a comet shower or a passing star. The chronicle under the journal tells what happened.

Select any world and choose **Stand on this world** to see its sky from the ground: the
star, moons and planets where they really are, with phases, eclipses and sunsets, over
craters, ice, lava, seas or city lights. In the sandbox you can call down a comet and
watch it arrive. A moon that falls onto its planet leaves a ring for a century, which
arches over anyone standing below it.

Calm worlds come to life. One that keeps its whole orbit in the green band grows seas
after 5 years, forests after 15, city lights after 40 and ships after 80. A failing
climate undoes them, and a heavy impact ends them at once.

In the sandbox a star can grow old and leave a white dwarf, collapse into a black hole, or
explode and leave a pulsar.
The hole has the mass of the star, so every orbit stays as it was, only in the dark.

Share link copies an address that holds the whole experiment; nothing is uploaded.
Cinema fills the window with your system, tours it, and saves pictures and short clips.

The field guide collects 50 things gravity does, from a first merger to Trojan
pairs and resonant chains. They count wherever they happen while you watch.
Its second page keeps your records, such as the longest peace and the fastest impact.

Use the music button to enable local synthesis. In view settings, Sound volume
controls the whole mix. Set Music to zero to hear only event cues.
See the [audiovisual iteration log](docs/audiovisual.md) for the changes.
