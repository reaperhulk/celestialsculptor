# Celestial Sculptor — iteration log

Every numbered review / implementation / validation record, with the historical
release plans and review targets written between them. The current design lives in
[DESIGN.md](../DESIGN.md).

## Review after iteration 110 — historical release plan

Implemented by development cycle 1 (iterations 111–119); the review below retains
its original findings and acceptance criteria as historical context.

Reviewed 2026-09-07 against `ff3b125`, which matches `origin/main`. Its GitHub
Actions run 34044553308 passed. The player reports 30 fps at rest and up to 60
while navigating; the supplied overlay shows a paused one-body system at DPR 2.
This supports keeping the present frame cadence and Rust / WASM / WebGL 2 stack.
The next release should help players understand an outcome, make a deliberate
change, and compare the result. This section is a plan, not completed work.

### Findings from source review and headless experiments

- Moon orbit controls mix reference frames. `Nudge` always uses the star's mass,
  position and velocity, even when the inspector shows an orbit around a planet.
  In the real WASM engine, a 0.003-Earth moon at 0.05 AU around a 318-Earth giant
  at 3 AU receives an impulse equal to about 41.8% of its moon orbital speed
  from the button labeled Boost 10%. The direction is also star-relative.
- The same nearly circular moon has eccentricity about 0.000006, but the shared
  `calm` predicate requires periapsis above 0.18 AU. The inspector consequently
  calls it eccentric and rounds its mass to 0.00 Earths. Moon orbital stability
  and stellar habitability need separate readings with appropriate units.
- Every successful command clears resonance observations. A WASM experiment
  with almost 160 years of measured libration loses its entire resonance track
  after changing only axial spin, which currently leaves orbital dynamics alone.
- Moon membership depends on its assigned `parent`. An unbound satellite is no
  longer counted as a moon, but its parent metadata continues to block planet
  tools. Captures by another planet are not classified. History and current
  orbital membership need distinct representations.
- The touch handler ends the entire gesture when one finger leaves a pinch;
  continuing with the remaining finger requires another touch. Mission 8's UI
  can also offer burns that the simulation rejects. These deserve focused
  interaction regressions, beyond viewport fit and successful button clicks.
- The 32-case native generator sweep still passes its finite-state checks.
  At 12 requested bodies, disorder 0.6 and 24 years, 3 of 8 nursery seeds have no
  mergers or ejections; the others yield at most two mergers and one calm formed
  world. Chaos produces zero to three mergers and no ejections in this sample.
  Calm systems remain calm and moon families retain all eight moons, as desired.
  These are measurements of one bounded sample, not universal generator claims.
- Resonance generation uses the same two planet masses, radii, phases and disk
  torque regardless of seed or disorder; seed changes their spin. Its current
  value is an authored demonstration, with limited variation.
- The notebook compares endpoint totals and requires manually saving the old
  run before branching. The resonance panel reports current values without a
  graph. The journal displays five recent events from a 24-event simulation
  buffer. The pieces exist, but following cause and effect takes too much work.
- Contacts always merge. More impact outcomes could add depth, but their value
  depends on players being able to see and compare what happened.

### Recommended delivery order

1. **Make moon observations and interventions trustworthy.** Introduce explicit
   host-relative burns for bound moons, with direction following their actual
   orbital motion. Show the reference body, burn strength and prograde/retrograde
   state. Separate moon orbit labels from stellar habitability, retain useful
   precision for small masses, and use days or local distances where clearer.
   Define loss, transfer and recovery of satellite membership without erasing
   origin history. Preserve resonance observations on purely rotational edits.
   Finish pinch-to-one-finger continuation and align visible controls with
   authoritative mission capabilities.

   Acceptance: renderer-independent prograde and retrograde moon burn cases at
   several phases; a circular moon never mislabeled solely due to small radius;
   escaped and transferred satellite cases; spin preserves an existing resonance
   track; browser checks for control availability and continuous touch gestures.
   Any change to command semantics or recorded outcomes requires a new replay
   rules version, with versions 1–3 retaining their existing behavior.

2. **Make encounters understandable and experiments easy to compare.** Add a
   compact event timeline with jump-to-before/after and optional pause or slow
   playback at major encounters. Preserve an original run automatically before
   branching. Show a selected body's mass, orbital size and eccentricity over
   time; add period-ratio and resonant-angle histories for a selected pair.
   Overlay the pre-encounter and post-encounter orbits in the appropriate frame.
   Compare branches at the same simulated age, with the changed conditions
   visible. On phones, use a compact inspector sheet so these additions leave
   enough room to watch and navigate.

   Acceptance: a player can inspect an impact, return to before it, change one
   condition and compare two preserved runs. Headless tests verify history across
   mergers, removed bodies, seeking and replay import. Histories have explicit
   sample and byte caps; analysis uses the worker and updates charts only when
   needed. Explain measured changes without claiming a definitive cause from
   just the strongest instantaneous gravitational pull.

3. **Build three strong challenge experiences around those tools.** Refine
   protecting a garden during accretion, timing a gravity assist, and keeping a
   moon family or resonant pair together. Give each a visible tradeoff, readable
   failure feedback, staged hints and optional mastery goals such as less matter
   or fewer interventions. Teach period ratio, observation time and libration
   before asking players to discover a resonance from an empty system. Keep the
   first two challenges short introductions.

   Acceptance: each revised challenge has multiple materially different winning
   command sequences, a plausible near miss, and regressions for cheap shortcuts.
   Measure time to first decision, first meaningful event and completion in
   simulated and playback time. Headless solvability is required; it does not by
   itself establish that the experience is understandable or fun.

4. **Make random systems produce varied, watchable stories.** Tune nursery and
   encounter generators using measured outcome distributions. Offer clear calm,
   active-formation and close-encounter choices, with a brief explanation of what
   to watch. Vary resonance starting conditions within tested families and show
   only settings that affect each style. Provide easy same-seed restart, change
   one parameter and save-this-system actions. Optional event-following should
   be interruptible immediately by manual camera input.

   Acceptance: expand the native sweep across star mass, body count, disorder,
   all five styles and longer observation windows. Report event timing, retained
   worlds, formation, escapes and resonance outcomes. Enforce explicit per-style
   expectations on a fixed validation set, with separate seeds to detect tuning
   that only works on the authored examples. Export every failing replay. Calm
   systems should not be forced to have destructive events.

5. **Expand collision outcomes after the observation loop works.** Prototype
   merging, grazing survival and a bounded debris-producing outcome, driven by
   encounter parameters. Begin with isolated headless collisions and tune the
   gameplay model before changing campaign rules. Track mass, material, linear
   and angular momentum, and the energy assigned to heat or dispersal. Define
   what happens at the body cap so fragmentation cannot erase unaccounted mass
   or create unbounded work. Surface the chosen outcome in the event inspector.

   Acceptance: tests cover head-on and grazing encounters, unequal masses,
   opposite orbital directions, replay parity and body-cap saturation. Add
   timestep-convergence checks for close passes and tight moons before extending
   the supported numerical range. Tidal locking and spin-orbit evolution are a
   later, separately tested physics milestone; current spin controls already
   support reversed rotation, but tides would change orbital dynamics and their
   momentum accounting.

### Performance and release requirements throughout

Keep the existing native → WASM → browser → exact-artifact Pages release path.
Add outcome and history checks to native/Node gates, preserving graphics-independent
verification. Grow browser coverage around real touch sequences and the complete
inspect / branch / compare workflow. Retain bounded all-pairs gravity at the
current system size; profile before changing the solver or renderer architecture.

Add reproducible on-device performance scenarios for a 64-body running system,
close moon tracking, simultaneous charts and navigation, and collision bursts.
Record frame-time percentiles and simulation throughput over sustained sessions,
with quality level, viewport, device and scenario seed. The target remains smooth
60 fps at High on modern iPhone/iPad hardware. Software-rendered CI timings should
not become a hardware-FPS gate; use deterministic payload, allocation, body and
history bounds in CI and device traces for frame pacing and thermal behavior.

The immediate implementation slice is item 1, followed by item 2 demonstrated
through one polished garden/encounter challenge. That gives the next changes a
concrete player journey and makes later generator and physics tuning reviewable.

## Iteration log

### 01 — Authoritative simulation foundation

Review needs: separate rules from graphics; establish real orbit dynamics; make
player actions replayable; verify conservation and invalid-command behavior.
Implemented: standalone Rust crate, fixed-step leapfrog, reacting star, inelastic
mergers with spin accounting, escape events, ten goal definitions, validated
commands, seed RNG, tick-stamped replays, and physics regression tests.
Validation: all 6 native regression tests pass in release mode, including a
100-year orbit with relative energy drift below 1e-7. Rust format check passes.

### 02 — Bounded, lossless replay

Review needs: reject malformed or resource-heavy imports; ensure generated belts
are reproducible; prevent the running game from exceeding its export limit; retain
floating-point command values through JSON.
Implemented: 600-year experiment cap, explicit exhausted status, exact float JSON
round trips, and replay / atomic belt / seeded RNG / property regression coverage.
Validation: 11 native tests, including 64 generated replay cases, pass.

### 03 — Executable campaign and agent CLI

Review needs: prove each mission is achievable through real player commands;
prevent empty systems from winning; expose tests and replays without a browser.
Implemented: 20 checked-in winning/losing campaign fixtures, continuous-hold and
budget/unlock tests, whole-orbit habitability test, and JSON-emitting `sculptor`
CLI (`verify`, `fixtures`, `replay FILE`). Fixtures are shared with future WASM tests.
Validation: all campaign fixtures and 15 native tests pass in release mode.

### 04 — Real WASM build and cross-target parity

Review needs: verify the deployed physics is the native engine; keep the web build
small and static; test the JS boundary and malformed imports.
Implemented: pinned wasm-bindgen crate/CLI contract, dependency-locked web package,
static build script, native-versus-WASM numerical comparisons for all 20 scenarios,
and bridge error atomicity tests. Native ES modules avoid a runtime framework.
Validation: release WASM builds and 21 Node tests run without a DOM or GPU.

### 05 — Worker lifecycle and bounded playback

Review needs: keep physics off the UI thread; make resets/imports atomic; bound
catch-up after stalls; pause at mission completion; expose errors to the player.
Implemented: dedicated ES-module worker, tested runtime command protocol, bounded
tick accumulator, explicit speed presets, step/rewind/export/import, and completion
pause. Runtime tests instantiate the real compiled WASM engine.
Validation: 24 Node tests pass, including controller lifecycle and backpressure.

### 06 — Orbital WebGL presentation

Review needs: show physical outcomes clearly; preview launch conditions; keep
picking correct under tilt and resizing; avoid external image/network dependencies.
Implemented: WebGL 2 procedural sphere shading, stellar corona, star field,
habitable annulus, AU grid, bounded trails, selection rings, analytic two-body
launch paths, and inverse projection. GPU effects are presentation-only.
Validation: 26 Node tests pass, including projection inverses at desktop/mobile
sizes and circular/escape preview geometry; JavaScript syntax checks pass.

### 07 — First playable interface

Review needs: expose the actual game immediately; connect every primary control to
the worker; keep the canvas visible on phones; handle loading and errors clearly.
Implemented: responsive orbital workspace, creation form, physics-derived counters,
mission explanation, journal, playback controls, help, reset confirmation, sandbox,
and worker request/error handling. Static checks verify DOM IDs and built assets.
Validation: production build, 26 headless Node tests, JS syntax, DOM contracts,
and all local entrypoint references pass. Touch picking follows in the next review.

### 08 — Direct manipulation and keyboard input

Review needs: make the orbital plane interactive on touch and mouse; support
precise keyboard placement; avoid accidental scrolling; revert canceled star edits.
Implemented: world picking, drag-to-position preview, pinch/wheel zoom, keyboard
play/pause/rewind/place/zoom, canvas arrow adjustments, input-focus safeguards, and
transactional star-reset cancellation. Pointer cancellation clears gesture state.
Validation: 28 Node tests pass; placement limits and nearest-body picking are
tested independently of the renderer; build and static web checks pass.

### 09 — Challenge map and persistent discoveries

Review needs: connect all ten challenges into progression; persist earned goals;
prevent skipping prerequisites; let completed challenges be revisited; ensure
pointer-generated values remain valid HTML form inputs.
Implemented: challenge map, sequential unlocks, idempotent discovery awards,
next-goal action, sandbox finale, validated profile storage, and finer numeric steps.
Validation: 30 Node tests pass, including a complete ten-award progression and
corrupt/denied storage. Build and static UI contracts pass.

### 10 — Recoverable experiments and portable replays

Review needs: retain experiments across reloads; recover from corrupt storage;
allow portable export/import; avoid stale autosaves after resets; survive storage
access denial. User increased the requested review loop from 30 to 100 iterations.
Implemented: versioned autosaves with a previous-snapshot fallback, paused resume,
JSON replay export/import, early import limits, save epochs, safe storage access,
and visible save status. Rust still validates and reconstructs imported commands.
Validation: 32 Node tests pass, including corrupt-primary recovery, oversized import
rejection, and unavailable storage. Production build and web contracts pass.

### 11 — Quiet ambience and event feedback

Review needs: make launches, impacts, escapes, and discoveries feel distinct;
respect browser autoplay rules; avoid audible background tabs or unbounded voices.
Implemented: opt-in Web Audio ambience, synthesized event motifs, a 12-voice cap,
node cleanup, visibility suspension, and an accessible mute toggle. No audio assets
or third-party media requests are required.
Validation: module syntax, production build, and the 32-test headless suite pass.
Audio playback remains gesture-gated and is covered by later browser lifecycle QA.

### 12 — Gated GitHub Pages release pipeline

Review needs: build once and deploy only tested output; protect PR runs from
deployment credentials; identify the published revision; document first-time setup.
Implemented: native → WASM/web → Pages job dependencies, artifacts, cache/toolchain
pins, least-privilege deploy permissions, revision metadata, public asset smoke
check, and development/release instructions. Deployment requires the repository's
one-time Pages source setting, which the connected API does not expose.
Validation: local native and WASM gates pass; workflow is pushed for Actions
verification. Public deployment verification waits for Pages enablement.

### 13 — Browser integration gate

Review needs: test actual worker startup and WebGL shader compilation; complete a
goal through UI controls; verify save reload and viewport fit; retain failure traces.
Implemented: production static test server with Pages subpath/MIME behavior,
desktop/phone Playwright scenarios, and a browser gate before artifact upload.
Validation: static checks and the headless logic suite pass. Local Chromium launch
is blocked by the workspace's socket restrictions; the identical browser suite
runs in the authorized GitHub Actions pipeline. Its results drive the next review.

### 14 — Continuous contact detection

Review needs: endpoint-only collision checks can miss fast debris crossing during
a substep; a fix must preserve nearby flybys and existing conservation behavior.
Implemented: closest-approach tests on the relative drift segment, without changing
the fixed timestep or allocating per-pair objects. Merged center-of-mass drift
remains compatible with subsequent contact checks in the same substep.
Validation: fast-impact and near-miss regressions, all 17 native tests, 20 campaign
fixtures, and native/WASM parity pass. GitHub Actions also passed all 8 browser
integration checks from iteration 13.

### 15 — Reproducible performance harness

Review needs: measure the real native/WASM cost before optimizing; exercise small,
medium, and maximum-size systems; separate compilation from measured simulation.
Implemented: deterministic 8/32/64-body fixtures, seven-sample native and WASM
benchmarks, median/max latency and tick throughput, and JSON reports (`npm run bench`).
Validation: the benchmark runs the same 2,048 fixed ticks on both targets. Timing
is reported rather than using flaky absolute shared-runner performance gates.

### 16 — Useful orbital inspection

Review needs: explain why a world satisfies or misses a goal; make all bodies
selectable without precise pointer input; show meaningful stellar information.
Implemented: keyboard-accessible body selector, mass/distance/eccentricity,
periapsis/apoapsis, orbital period, escape status, and stellar habitable-zone bounds.
Orbital period is computed in Rust, with independent Kepler-law regression tests.
Validation: 19 native tests and WASM parity pass; production web contracts pass.
The Pages release from iteration 13 passed its public revision and asset checks.

### 17 — Add view controls and reduced decorative motion

Review needs: Let players declutter dense systems, hide predictive guides, and honor reduced-motion preferences.
Implemented: Grid, trails, preview and decorative-motion controls, a camera reset, and an explanation of the two-body preview assumption.
Validation: Production build and static DOM/module checks pass; controls only affect presentation.

### 18 — Back up discoveries with portable experiments

Review needs: A replay alone cannot move earned discoveries to another device; imports must keep existing progress and preserve CLI-compatible raw replays.
Implemented: A versioned full backup format, explicit backup download, raw-replay compatibility, and progress merging only after Rust accepts the experiment.
Validation: Archive round-trip and compatibility tests pass with the complete Node suite and web build checks.

### 19 — Bound dense replay reconstruction work

Review needs: The 600-year cap alone still permits slow imports of dense systems and request timeouts.
Implemented: A deterministic 20-million pair-tick work budget, explicit exhausted state, replay work-limit validation, and a player-facing limit explanation.
Validation: Native budget and replay tests, production WASM build, and native/WASM parity pass.

### 20 — Improve control readability and touch targets

Review needs: Several regular labels and journal entries used undersized type, while mobile creation controls needed more vertical room.
Implemented: Fourteen-pixel primary labels, a twelve-pixel secondary floor, larger button targets, and a taller mobile sculpting panel with simplified canvas hints.
Validation: Production build and static web checks pass; the browser viewport suite remains a required release gate.

### 21 — Cover standard viewports and compact landscape layouts

Review needs: The viewport gate covered only two sizes, and short screens could overlap scene overlays or crowd the header.
Implemented: Seven desktop, tablet, phone and landscape configurations; document-height assertions; compact-screen overlay rules; smaller-screen branding and safe-area handling.
Validation: Production/static checks pass. The expanded 28-case browser matrix runs in GitHub Actions.

### 22 — Reduce worker serialization and paused traffic

Review needs: Playback serialized the full world twice per batch merely to inspect completion, and paused worlds emitted redundant snapshots.
Implemented: A compact WASM status flag API, thirty-Hz active snapshot publication, immediate completion updates, and no idle heartbeat traffic.
Validation: A real-WASM runtime regression proves stepping performs no full snapshot reads; native/WASM parity and controller tests pass.

### 23 — Protect active deployments during continuous iteration

Review needs: Canceling every prior main-branch run can interrupt Pages publication while frequent improvements are pushed.
Implemented: PR runs still cancel superseded work, while main-branch releases finish and only the newest pending main run is retained by Actions concurrency.
Validation: Workflow YAML parses and dependency/permission gates are checked; existing simulation and browser jobs remain deployment prerequisites.

### 24 — Cache render metadata and launch geometry

Review needs: Every animation frame repeated uniform lookups, orbital searches, body sorting, and unchanged launch-path trigonometry.
Implemented: Per-context uniform caches, per-snapshot orbit maps and drawing order, and launch geometry recomputed only when starting conditions change.
Validation: Web build, module contracts, and geometry tests pass; the browser gate compiles and exercises the renderer.

### 25 — Pin release actions to verified source revisions

Review needs: Mutable action tags can change the build environment independently of a game commit, undermining reproducibility.
Implemented: Verified immutable SHAs for every external action, readable version comments, and explicit Rust toolchain inputs when using pinned action revisions.
Validation: GitHub source refs were resolved directly; YAML parsing and a complete action-SHA audit pass.

### 26 — Make rewinds faithful and add placement undo

Review needs: Flattening later interventions into tick zero can exceed body limits and does not restore the original setup; experimenting also needs a simple undo.
Implemented: Core-owned rewind retaining only initial commands, atomic undo by replay reconstruction, a placement-undo control, and clearer help text.
Validation: Initial-setup fidelity, undo replay equivalence, empty-undo atomicity, native tests, and WASM/controller tests pass.

### 27 — Resolve collision chains to contact closure

Review needs: A late merger can grow into an earlier body after that pair was already checked, leaving an unresolved overlap at the end of a substep.
Implemented: Bounded repeated contact passes until no bodies merge, plus a last-substep three-body collision regression that checks momentum.
Validation: Collision-chain, near-miss, conservation, campaign, and WASM parity tests pass.

### 28 — Fix terminal UI updates and landscape creation access

Review needs: The expanded browser matrix found a missed completion update after worker throttling and a launch button below the landscape panel viewport.
Implemented: Semantic state transitions bypass UI throttling; short landscape layouts place the primary launch action first. The existing failing browser cases remain unchanged.
Validation: Headless presentation regressions reproduce and cover the completion race; all Node tests and production checks pass. Actions reruns the 28 browser cases.

### 29 — Reuse CPU and GPU geometry buffers

Review needs: Dense trails rebuilt large JavaScript and typed arrays and reallocated GPU storage every frame.
Implemented: Fixed-capacity typed vertex streams, direct writes, reusable GPU buffers with subrange uploads, and explicit overflow guards.
Validation: Maximum-body trail/preview capacity and buffer-reuse tests pass, along with production module checks.

### 30 — Expose reproducible experiment seeds and transactional conditions

Review needs: Debris always used seed 42, and live state updates could overwrite a proposed stellar change while its confirmation was open.
Implemented: A validated full-range experiment seed control, seed identity in the scene, and captured condition overrides applied only after confirmation.
Validation: Seed boundary tests, all Node tests, production build, and DOM contracts pass. Thirty review iterations are complete; the requested loop continues to 100.

### 31 — Add seeded debris disks with controllable disorder

Review needs: A single narrow belt limits initial-condition experiments and makes formation outcomes repetitive.
Implemented: An authoritative SeedDisk command with radial width, body count, orbital-speed disorder, deterministic generation, atomic limits, and matter accounting.
Validation: Seeded disk evolution and replay equivalence, invalid-disk atomicity, native regression tests, and WASM parity pass.

### 32 — Expose disk formation controls in the game

Review needs: The new disk simulation needs understandable controls and a clear connection between orbital disorder and accretion.
Implemented: An unlocked disk-formation panel with center, width, fragment count, cost, and speed-disorder controls, plus real-WASM command-boundary coverage.
Validation: The new disk bridge test, complete Node suite, web build, and DOM contracts pass.

### 33 — Repair malformed campaign progress conservatively

Review needs: A corrupted profile could display later discoveries without their prerequisites, and oversized local profile data had no explicit bound.
Implemented: Canonical contiguous completion prefixes, bounded profile reads, duplicate cleanup, and preservation of all valid early achievements.
Validation: Progression, archive compatibility, and corrupt-profile regression tests pass.

### 34 — Record the causes of each experiment in its journal

Review needs: The journal still said the star was waiting after worlds were placed, obscuring the relationship between setup and outcome.
Implemented: Authoritative placement and disk/belt seeding entries with distances and speeds, retained through replay and bounded to 24 events.
Validation: Journal bounds and replay identity tests pass alongside native and WASM scenario suites.

### 35 — Show authoritative progress for each goal requirement

Review needs: Multi-part challenges did not show whether world count, giant count, or habitability was preventing success.
Implemented: A fixed-size Rust objective set used directly to evaluate goals and a live requirement checklist in the mission panel, with no per-tick heap allocation.
Validation: All authored winning/losing scenarios and a three-part final-goal regression pass; WASM parity and web contracts pass.

### 36 — Add budgeted orbital nudges as replayable interventions

Review needs: Players could only add bodies after starting a run; rescuing or deliberately destabilizing an orbit needs a controlled physical intervention.
Implemented: Validated radial/tangential velocity nudges costing one matter, advanced-tool unlocks, body-target checks, motion-direction handling, and journal/replay support.
Validation: Velocity, mass, position, replay, invalid-target and atomicity regressions pass with native and WASM suites.

### 37 — Let players rescue or destabilize inspected orbits

Review needs: Orbital nudges need clear player controls, and simultaneous radial/tangential components should respect the advertised total impulse limit.
Implemented: Contextual speed/inward/outward nudge controls, one-matter cost labels, total-vector impulse validation, and generalized edit undo wording.
Validation: Impulse-boundary native tests pass; browser coverage now nudges a real world and undoes the edit; production and Node checks pass.

### 38 — Preserve recoverable saves under corruption and quota pressure

Review needs: A corrupt primary could overwrite the last good backup, and backup quota failure prevented a fresh primary save.
Implemented: Validate the previous snapshot before rotation and isolate optional backup writes from primary saving.
Validation: Storage regressions verify corrupt-primary recovery and a full backup quota without losing the new primary.

### 39 — Release pending actions immediately when the worker fails

Review needs: Fatal worker errors left actions waiting fifteen seconds and accepted more work after failure.
Implemented: Extract a bounded request channel with synchronous-post error cleanup, out-of-order matching, timeout disposal, and fatal shutdown.
Validation: Three channel tests cover response ordering, worker death, post failures and timeouts; app syntax checked.

### 40 — Compare advanced interventions across native and WebAssembly

Review needs: Existing campaign parity fixtures predated variable-width disks and orbital burns.
Implemented: Replay timed disk formation, burns and giant placement at three stellar masses through both actual engines; verify reimport is exact.
Validation: Three advanced native/WASM parity cases pass, including event equality and position/velocity tolerances.

### 41 — Test gravity against coordinate and moving-frame symmetries

Review needs: Energy tests alone can miss axis-specific forces or accidental use of absolute star coordinates.
Implemented: Add independent rotation and Galilean-invariance tests for evolving three-planet systems and orbital diagnostics.
Validation: Native symmetry tests pass after two years in rotated, translated and uniformly moving frames.

### 42 — Verify stellar recoil and stability at the playable extremes

Review needs: The common one-AU test did not cover the fastest permitted orbit or verify that the star actually reacts.
Implemented: Check barycenter motion against conserved momentum and run circular systems at both stellar-mass and launch-radius limits.
Validation: Eight physics tests pass, including two-orbit stability at 0.25 and 6 AU and an independently predicted moving barycenter.

### 43 — Hide misleading orbit previews while conditions are invalid

Review needs: Clearing a number field silently converted it to zero, drawing an invalid preview during editing.
Implemented: Validate launch fields before unit conversion and show the field-specific correction while suppressing invalid geometry.
Validation: Boundary, empty-field, nonfinite and type tests pass; app syntax checked.

### 44 — Give journal events stable identities within each experiment

Review needs: Tick, event kind and body were insufficient to distinguish repeated edits on a paused world.
Implemented: Assign deterministic monotonic event IDs while retaining only the latest 24 journal entries.
Validation: Fifty same-tick interventions remain distinct, bounded and exactly reproducible through replay.

### 45 — Keep reconstructed history silent and bound event tracking

Review needs: Imports and rewinds could replay old sound effects, while heard-event memory grew with session activity.
Implemented: Version worker timelines and replace the event set with a constant-space cursor; add disk and burn motifs to real event playback.
Validation: Actual-WASM timeline-generation tests and cursor tests cover failed imports, rewinds, duplicate snapshots and new events.

### 46 — Clear visual history when an experiment timeline changes

Review needs: Same-tick undo or import could connect an old path to a different world with the same body ID.
Implemented: Update trail history using timeline generations, prune removed bodies even while paused, and clear vanished selections.
Validation: Trail regressions verify same-tick replacement, deletion, paused duplicates and the 192-point bound.

### 47 — Remember display preferences and offer lower GPU resolution

Review needs: Display choices disappeared on reload and high-density devices always rendered at double resolution.
Implemented: Persist validated display settings and add a battery-saver resolution choice while respecting the initial system motion preference.
Validation: Preference tests cover malformed values, motion overrides, unavailable storage and resolution round trips; static build checks pass.

### 48 — Reduce idle and hidden-tab rendering work

Review needs: The renderer drew every display refresh while paused, including 120-Hz screens, despite a separate fixed-step simulation.
Implemented: Cap active rendering at 60 FPS, battery mode and paused scenes at 30, reduced-motion idle scenes at 15, and skip hidden frames.
Validation: A synthetic 120-Hz clock verifies all four frame budgets and immediate visibility recovery.

### 49 — Add reproducible sandbox starting points with verified outcomes

Review needs: A blank sandbox provided little guidance for discovering formation, stellar escape and giant interactions.
Implemented: Define four data-driven initial-condition recipes and test their promised outcomes directly in native Rust.
Validation: Quiet garden, crowded nursery, distant giant and wanderer recipes exhibit their stated behavior after four simulated years and replay exactly.

### 50 — Make sandbox starting points playable and editable

Review needs: Verified recipe data needed a discoverable in-game entry point and safe replacement of an existing experiment.
Implemented: Add a sandbox recipe picker that imports ordinary editable commands, preserves the chosen seed, confirms replacement, and autosaves.
Validation: Build and DOM checks pass; a real-browser recipe selection regression joins the seven-viewport CI suite.

### 51 — Bound command-line replay reads and clarify invocation errors

Review needs: The headless CLI read an entire file before enforcing its size limit and silently ignored extra arguments.
Implemented: Limit reads to one byte beyond the import cap, reject ambiguous arguments, and provide discoverable help.
Validation: Process-level CLI tests verify help, exit failures, missing and extra arguments, oversized files and malformed replays.

### 52 — Expose authoritative tool costs and remaining editing capacity

Review needs: The interface duplicated unlock thresholds and could only discover budget or capacity errors after submitting an action.
Implemented: Publish fixed-size tool availability plus body and command capacity directly from Rust status.
Validation: Campaign tests verify starting unlocks, giant cost, budget depletion and capacity changes after eight accepted commands.

### 53 — Explain unavailable placements before the player submits them

Review needs: Players could repeatedly attempt unaffordable placements without an explanation until the worker rejected them.
Implemented: Drive launch availability from Rust tool metadata, explain depleted matter or edit/body limits, and disable unaffordable nudges.
Validation: Guidance tests cover each resource limit and unlocked state; DOM and syntax checks pass.

### 54 — Reject malformed playback input without poisoning the worker clock

Review needs: A nonfinite elapsed sample permanently made tick debt NaN, and string playback values were silently coerced to true.
Implemented: Ignore invalid clock samples, require a boolean play state, and report null protocol messages as ordinary errors.
Validation: Actual-WASM runtime tests verify unchanged state after invalid samples and successful advancement afterward.

### 55 — Name dialogs and expose active modes to assistive technology

Review needs: Dialogs relied on visual headings without accessible names, and active mode and panel states were conveyed only by color.
Implemented: Connect dialog labels, expose pressed states for mode and panel controls, and extend the static gate to detect broken accessible references.
Validation: The expanded DOM contract check passes for all labels, descriptions and control targets.

### 56 — Keep body inspection and orbital edits usable without WebGL

Review needs: The body list depended on renderer-owned selection, so graphics failure unnecessarily disabled otherwise independent game interactions.
Implemented: Own selection in the app and provide a clear graphics-failure message while keeping the worker and all form controls available.
Validation: Static checks pass; a CI browser regression disables WebGL and exercises real WASM placement, inspection, nudge and stepping.

### 57 — Fingerprint every deployable application asset

Review needs: Revision metadata identified a build but did not prove that its worker modules and WASM bytes belonged to that build.
Implemented: Emit a sorted SHA-256 and size manifest for all runtime assets, and verify it in the local and CI static gate.
Validation: A fresh WASM build passes complete asset integrity comparison.

### 58 — Verify every published module against the tested artifact

Review needs: A successful HTTP response could still serve a stale worker, mixed release, or wrong WASM MIME type.
Implemented: Verify the deployed revision, required asset set, file sizes, SHA-256 hashes and WASM content type with bounded parallel requests and CDN retries.
Validation: Offline publication tests reject stale revisions, altered module bytes, missing workers and invalid WASM serving types.

### 59 — Track simulation and snapshot costs in every successful CI build

Review needs: Performance measurements were manual and did not expose the cost of preparing worker snapshots.
Implemented: Benchmark serialization and parsing alongside native/WASM stepping, publish machine-readable results, and add a compact Actions summary.
Validation: Eight-, 32- and 64-body benchmark cases produce finite timings and bounded snapshot sizes; performance remains informational rather than a flaky absolute gate.

### 60 — Retain orbit preview geometry across live availability updates

Review needs: Refreshing authoritative placement availability recreated identical preview vertices several times per second.
Implemented: Cache analytic preview paths by distance, angle and speed, independent of body color and live status.
Validation: One thousand unchanged drafts reuse the same geometry; changed and invalid drafts invalidate it correctly.

### 61 — Run the physics engine in Chromium Firefox and WebKit

Review needs: Node and Chromium parity did not exercise the other major browser WebAssembly engines.
Implemented: Add Firefox and WebKit engine projects using real compiled WASM, with all sandbox recipes and exact replay reconstruction.
Validation: Browser configuration and spec syntax pass locally; the expanded Actions gate installs and runs all three browser engines.

### 62 — Save edits promptly and preserve requests arriving during a save

Review needs: A quick reload could lose the latest edit, and save requests made while an export was pending were dropped.
Implemented: Debounce successful edits into a 250-ms save and serialize overlapping save work with one coalesced successor.
Validation: Scheduler tests verify no concurrent writes, bounded coalescing, latest-request preservation and recovery after failure.

### 63 — Expose outcome totals and verify where removed matter goes

Review needs: The bounded journal eventually hid older outcomes, and stellar absorption and escape needed explicit mass-ledger regressions.
Implemented: Publish lifetime collision, escape and absorption totals in status and independently test retained plus escaped mass.
Validation: Native tests confirm an absorbed world increases stellar mass while an escaped world is accounted for separately.

### 64 — Give sandbox play its own guidance and persistent outcome totals

Review needs: Sandbox text asked players to meet a nonexistent goal, while old collisions disappeared from the short journal.
Implemented: Use mode-aware guidance, hide sandbox goal progress, and show lifetime mergers, escapes and stellar impacts.
Validation: Guidance tests cover empty and active sandbox, held conditions, completion and exhaustion; DOM checks pass.

### 65 — Exercise graphics loss and recovery without interrupting physics

Review needs: Context restoration could throw an uncaught shader or allocation error, and recovery had no browser regression.
Implemented: Keep restoration failures contained with an export-first recovery message; exercise live context loss, continued stepping and restoration in CI.
Validation: Renderer and browser spec syntax pass; the real-browser regression verifies world count and time survive loss and recovery.

### 66 — Keep sound state accurate when browser audio activation fails

Review needs: Rejected audio resume left the sound toggle claiming it was enabled, and rapid clicks could overlap transitions.
Implemented: Commit the enabled state only after successful audio activation and serialize UI toggles while testing voice disposal and limits.
Validation: Audio lifecycle tests cover blocked activation, recovery, visibility suspension and the twelve-voice resource cap.

### 67 — Clarify orbital burn strength and test moving-frame directions

Review needs: Burn labels implied a percentage of current speed even though impulses use local circular speed; radial and retrograde cases lacked coverage.
Implemented: Explain the burn reference speed and verify radial direction after orbital motion, retrograde boosts, unlocks and exact budget exhaustion.
Validation: Six native burn tests pass, including atomic rejection after the final matter unit is spent.

### 68 — Provide recovery for failed or stalled worker startup

Review needs: Worker construction errors escaped the app and a stalled WASM download could leave the loading screen indefinitely.
Implemented: Catch startup failure, bound initialization time, release pending requests, disable dead controls, and present a reload action.
Validation: Static checks pass; a browser regression injects worker construction failure and verifies visible recovery without uncaught errors.

### 69 — Export self-contained bug reports for headless reproduction

Review needs: A report of unexpected behavior lacked the exact commands and build context needed to reproduce it independently of graphics.
Implemented: Add an explicit help action exporting an import-compatible backup with revision, browser, viewport and display settings.
Validation: Report tests prove reproduction metadata is retained and the same file still restores the experiment and discoveries.

### 70 — Isolate browser-specific launch configuration after CI feedback

Review needs: CI passed 56 cases but Firefox and WebKit inherited the global Chromium channel; undefined overrides did not clear Playwright defaults.
Implemented: Move Chromium channel and GL options into Chromium projects only and add a configuration regression against cross-engine leakage.
Validation: Configuration regression passes and Playwright discovers the complete matrix without launching a browser locally.

### 71 — Reproduce portable backups and bug reports directly in the CLI

Review needs: The new report carried a replay but required manual JSON extraction before headless reproduction.
Implemented: Teach the CLI to unwrap versioned backups and reports with a bounded 600-KB document read, retaining the raw replay limit.
Validation: Process-level tests execute an exported report and reject unsupported backup versions and oversized documents.

### 72 — Pause experiments while the player decides whether to replace them

Review needs: Time and outcomes continued changing behind replacement confirmations, and asynchronous callback failures were not consistently contained.
Implemented: Pause before confirmation, resume the same visible timeline on cancellation, serialize confirmations and contain callback errors.
Validation: Static checks pass; a browser regression checks a frozen tick during confirmation and resumed playback after cancellation.

### 73 — Normalize wheel units and ignore extra fingers during camera gestures

Review needs: Line-mode mouse wheels zoomed much more slowly than pixel devices, and a third touch could unexpectedly move the launch draft.
Implemented: Normalize wheel deltas before applying bounded zoom and reserve all multi-touch input for the active camera gesture.
Validation: Input tests compare equivalent pixel, line and page gestures, reverse motion, nonfinite samples and large-delta bounds.

### 74 — Commit reset presentation only after the simulation accepts it

Review needs: The app changed mission and control state before reset validation, so a rejected configuration could leave stale presentation.
Implemented: Build reset configuration transactionally, await authoritative acceptance, and restore current controls on failure.
Validation: DOM checks pass; a browser regression submits an invalid stellar mass, verifies control recovery, and then successfully places a world.

### 75 — Catch stale builds and missing module dependencies before browser tests

Review needs: Syntax and entrypoint checks could pass while a newly imported module was absent or dist still contained older source files.
Implemented: Verify every source asset matches the build and resolve literal module, worker and fetched-data references inside the artifact.
Validation: Dependency-reference tests and a fresh complete build pass the strengthened static gate.

### 76 — Verify a dense experiment can reach its real work limit and replay

Review needs: The work-cap regression set the counter manually and did not prove a naturally exhausted run remained exportable.
Implemented: Advance a 64-body system to exhaustion, reconstruct its full replay, reject an extra tick, and verify further stepping is inert.
Validation: The real bounded-work regression passes without modifying simulation counters or relying on wall-clock thresholds.

### 77 — Stop batch advancement immediately at the experiment limit

Review needs: The natural-exhaustion test exposed billions of no-op step calls after the work limit when native callers requested a very large batch.
Implemented: Break the batch loop as soon as the experiment is exhausted, preserving state while bounding actual execution work.
Validation: The unchanged u32::MAX batch and replay regression passes with early termination; all workspace tests pass.

### 78 — Publish representative game screenshots for release review

Review needs: Passing geometry and interaction checks did not give reviewers a convenient view of the actual rendered release.
Implemented: Capture deterministic paused desktop and phone systems through real UI commands and retain the images as CI artifacts.
Validation: Preview test syntax and browser discovery pass; screenshots are captured in the authorized CI browser environment.

### 79 — Let players set and retain a comfortable sound level

Review needs: Opt-in sound had a fixed output level and no way to adjust it independently of device volume.
Implemented: Add a remembered volume control with smooth gain changes, clamped input and no automatic audio activation.
Validation: Audio and preference tests cover pre-activation volume, bounds, malformed gains and muted settings; fresh build checks pass.

### 80 — Preview disk boundaries and explain formation limits

Review needs: Individually valid disk fields could combine into an invalid radial span or exceed remaining body capacity.
Implemented: Show the whole disk range, validate combined conditions before submission, and explain matter, action and body limits from Rust status.
Validation: Disk guidance tests cover edge overlap, empty fields, exact capacity and budget boundaries; build checks pass.

### 81 — Provide one command for the complete graphics-independent verification loop

Review needs: Contributors had to remember several commands and could accidentally skip native rules, WASM parity or artifact checks.
Implemented: Add npm run verify with fail-fast formatting, lint, native tests, build, static contracts and Node tests; document play and local startup.
Validation: The complete documented headless verification command passes from the repository root.

### 82 — Detect toolchain and release metadata drift before building

Review needs: Rust, npm, the binding generator and CI repeated version pins that could diverge during maintenance.
Implemented: Validate application versions, Rust pins, exact wasm-bindgen CLI compatibility and immutable Actions references; lock CI lint dependency resolution.
Validation: The new contract verifier and a fresh build pass with the installed generator and checked-in lockfiles.

### 83 — Generate multi-body histories with timed edits for replay testing

Review needs: The original property test used one launch and did not explore sequences of evolving worlds and orbital interventions.
Implemented: Generate up to nine timed placements and burns across 64 seeded cases, then verify finite outcomes and exact JSON replay reconstruction.
Validation: All generated stateful histories pass; the failing seed would be retained by proptest if a regression is found.

### 84 — Measure actual orbital return times against Kepler predictions

Review needs: The prior period test checked the diagnostic formula but did not independently measure an integrated orbit.
Implemented: Detect interpolated returns across the initial direction for 18 circular and elliptical systems across radii and stellar masses.
Validation: Measured simulation periods agree with independent Kepler predictions within 0.1 percent in every supported case.

### 85 — Check that repeated dense experiments do not keep growing the WASM heap

Review needs: Correct replay outputs did not establish that repeated resets, imports and freed simulations released their allocations.
Implemented: Exercise 160 dense simulation lifecycles with actual WASM and compare heap size after allocator warmup.
Validation: Imports, snapshots, rewinds, undo and free operations remain within one WASM page of the warmed heap size.

### 86 — Serialize worker snapshots directly from borrowed simulation data

Review needs: Snapshot benchmarks showed avoidable allocation and copying from constructing a complete intermediate JSON value tree.
Implemented: Use a typed borrowing snapshot serializer, retaining only the small derived orbit list instead of cloning every body and event into JSON values.
Validation: Actual-WASM parity, lifecycle and full Node suites pass; native/WASM and snapshot benchmarks complete with the new serializer.

### 87 — Prevent structurally valid corrupt saves from poisoning recovery history

Review needs: A primary could pass shallow JSON checks while containing invalid physics configuration and still overwrite the good backup.
Implemented: Rotate only a primary successfully written by this session, leaving the existing recovery snapshot intact when disk contents are untrusted.
Validation: Storage regressions cover semantically invalid JSON, successful subsequent rotation and the earlier quota/corruption cases.

### 88 — Fail browser tests on uncaught errors throughout each interaction

Review needs: The original browser error check inspected only startup, allowing later event-handler failures to pass unnoticed.
Implemented: Use a shared browser fixture that captures and asserts uncaught application errors after the full test, including fallback and cross-engine flows.
Validation: Playwright discovers all tests with the shared fixture; coverage now spans the entire interaction lifetime.

### 89 — Use the exact angular domain in generated histories after lint feedback

Review needs: CI correctly rejected an approximate full-turn constant introduced by the new property generator.
Implemented: Use the standard TAU constant so generated angles cover the exact full circle and satisfy the required lint gate.
Validation: Workspace formatting and warning-free Clippy pass, followed by the generated multi-body replay test.

### 90 — Move notifications away from phone creation controls after visual review

Review needs: Actual CI screenshots showed a narrow toast obscuring the phone placement button and its label.
Implemented: Anchor notifications inside the orbital scene, allow a readable width, keep pointer input available, and wait for transient notices before review screenshots.
Validation: Fresh build and static checks pass; a browser regression checks notification placement against the actual scene bounds.

### 91 — Catch undefined design tokens before they silently lose styling

Review needs: The recipe heading referenced an undefined gold token, silently falling back to ordinary text color.
Implemented: Use the established amber token and add a stylesheet contract that catches missing custom properties while allowing explicit fallbacks.
Validation: Token regression tests and the full static build contract pass.

### 92 — Complete the project license and align package metadata

Review needs: The Rust workspace declared MIT licensing but the public repository lacked the corresponding license file and npm metadata.
Implemented: Add the declared MIT license, align npm and lockfile metadata, and extend the release contract to detect license mismatches.
Validation: The metadata contract passes and the license is linked from the project README.

### 93 — Expose orbital and conservation diagnostics in headless replay output

Review needs: The CLI reproduced body state but required callers to reimplement diagnostics to understand an unexpected orbit.
Implemented: Report per-body orbital elements, tick, energy, momentum, angular momentum, retained/escaped mass and work usage with replay output.
Validation: Process-level CLI tests verify useful orbital classifications and conservation metadata from a real evolved replay.

### 94 — Prevent held shortcuts from spending matter repeatedly

Review needs: Key repeat could place many worlds or toggle playback repeatedly, and scene shortcuts lacked an end-to-end regression.
Implemented: Ignore repeats for placement, playback and rewind while retaining continuous arrow adjustments; document the keyboard controls in help.
Validation: Fresh build checks pass; a browser regression covers focused-field isolation, arrows, placement repeat suppression and playback shortcuts.

### 95 — Verify the public directory URL serves the exact tested game

Review needs: The expanded asset verifier checked index.html directly but no longer proved the user-facing directory URL served the same entrypoint.
Implemented: Hash the public root response as well as individual assets, catching stale default documents or misdirected entrypoints.
Validation: Publication tests now reject an incorrect root page even when every named asset is otherwise correct.

### 96 — Gate release payload growth with explicit performance budgets

Review needs: Runtime benchmarks did not prevent accidental bundle growth from slowing first load on phones.
Implemented: Add deterministic total, WASM and JavaScript byte budgets to the static gate and document how to review deliberate increases.
Validation: Budget boundary tests pass; the current release is approximately 383 KB uncompressed with a 285-KB WASM module.

### 97 — Attach a machine-readable release inventory after the test gates

Review needs: Reviewing a successful build required piecing together its revision, toolchain, content and payload from several logs.
Implemented: Generate a release inventory from the actual WASM mission catalog and built assets, publish it as an artifact, and summarize it in Actions.
Validation: The report command lists the current tested-build metadata, ten challenges, four recipes and verified payload sizes.

### 98 — Document the complete release runbook and distinguish dirty local builds

Review needs: The contributor guide lagged behind the three-browser pipeline and local build reports could be mistaken for exact committed releases.
Implemented: Record dirty-source provenance in builds/reports and update architecture, replay limits, test layers, artifacts, deployment and rollback instructions.
Validation: Fresh build, metadata/static checks and portable-report tests pass with the updated provenance fields.

### 99 — Validate JavaScript numeric and payload boundaries before simulation work

Review needs: The generated u32 bridge silently truncated fractional and nonfinite tick values, while configuration and command JSON lacked their own small input caps.
Implemented: Validate finite integral tick counts explicitly and bound configuration/command payloads before parsing.
Validation: The complete headless verification passes, including atomic rejection of negative, fractional, nonfinite and oversized inputs through actual WASM.

### 100 — Audit the complete 100-iteration foundation and release gates

Review needs: The final handoff needed a machine-checkable record that every requested iteration included review, implementation and verification.
Implemented: Add a continuous numbered-history audit to local verification and CI, record the completed scope and future expansion boundaries, and run the full release checks.
Validation: All 100 review records pass the audit; formatting, Clippy, native tests, actual-WASM/Node tests, artifact contracts and performance benchmarks pass locally. GitHub Actions repeats the browser and deployment gates for this commit.

## Next review targets

The 100-iteration foundation is complete. Optional later expansions include
inclined three-dimensional orbits, an in-game mission editor, and larger systems
with separately benchmarked spatial acceleration.
Future changes should preserve the headless-first verification contract, review
saved-replay compatibility, and retain the exact-artifact Pages release path.

### 101 — Mutual gravity, growing impacts, moons and reversible rotation

Review needs: make mutual gravity consequential and prove it without graphics;
correct order-dependent merger types; support satellites and retrograde motion;
keep existing experiments reproducible as physical contact precision improves.
Implemented: custom bounded Earth masses, conserved rock/ice/gas composition,
impact mass/radius/energy/orbit evidence, moon placement inside a conservative Hill
limit, signed orbital speeds, and independent axial spin. Version 2 uses 0.0001 AU
softening and 0.002 AU Earth reference contact radii so moons fit inside Hill regions.
Every body still attracts every other body, including the reacting star. Version 1
imports retain their original radii, softening and merger classification. Display
sizes remain exaggerated; the model is planar and mergers remain inelastic.
Validation: 55 native tests pass, including 20-year prograde/retrograde moon survival,
causal neighboring-body perturbation, collision volume/momentum/orbit checks and
old-executable replay fixtures. Clippy is clean; actual WASM tests verify impacts,
moons and reverse spin as well as the existing native/WASM parity suite.

### 102 — Readable worlds, close-up navigation and device frame timing

Review needs: show merger growth and changed orbits; replace tiny generic planets;
make navigation deliberate on mouse and touch; inspect moons at their own scale;
measure actual rendered frames on the device instead of assuming 60 fps.
Implemented: radius-proportional bodies, lit procedural terrain/oceans/clouds/ice,
banded ringed giants, star-relative lighting, impact heat and expanding debris,
selected osculating orbits and neighboring-pull readings. Drag pans by default;
placement is explicit. Pointer-anchored wheel zoom, moving pinch centers, inertial
pan, body follow, Fit, keyboard navigation and moon-scale zoom share tested camera
math. Added custom mass, orbital direction, moon and independent spin controls.
The View toggle and ?fps=1 show rendered FPS, p95 interval, draw CPU time and tick
throughput. Rendering interpolates worker snapshots; buffers remain bounded.
Validation: headless camera, radius-growth, orbital geometry and frame-meter tests
pass. Browser tests exercise navigation without accidental edits, moon controls and
the URL flag. Mobile statistics occupy a separate strip; the release browser matrix
and screenshots review real shader compilation and standard viewport control fit.

### 103 — Formation, seeded universes and observable resonance

Review needs: challenges must depend on interaction and history; offer systems to
watch, including moons and resonant capture; preserve old saves; reduce CPU cost
without changing physical outcomes or weakening cross-target verification.
Implemented: a five-mission formation chapter with accretion, an undamaged garden,
a giant's inner nursery, initially bound gravity-assisted escapes and moon survival.
Later missions combine formation/habitability/moons and observed resonant angles.
Near period ratios remain candidates until a bounded angle reverses over at least
eight outer orbits. Sandbox disk migration provides an explicit dissipative path
into resonance; a gas momentum ledger distinguishes this from closed N-body motion.
Added five seeded generator styles, nine recipes, clickable journal events and
condition-specific clues. Version 3 preserves version 1/2 initialization and goals;
shared libm math removes native/WASM trigonometric drift in chaotic seeded fixtures.
Reused gravitational accelerations reduce eight pairwise evaluations to five per
tick; non-moons now avoid unnecessary parent searches.
Validation: 44 winning/losing campaign fixtures pass native/WASM trajectory and exact
event comparisons. Tests distinguish ratio coincidence from libration, cover a
160-year resonant pair and migration capture/control, reject formation stacking and
slingshot exploits, and replay generated systems. A 32-case seeded outcome sweep
runs headlessly in CI. Browser coverage adds generation and formation tool wiring.

Disk migration is a prescribed drag/torque model, not a hydrodynamic gas simulation.
The resonance detector is an observational first-order, coplanar, prograde diagnostic;
it does not prove permanent capture or cover every resonance family. Its resonant
angle convention follows [celmech's numerical resonance models](https://celmech.readthedocs.io/en/latest/numerical_resonance_models.html).

### 104 — Named experiments, timeline checkpoints and outcome comparisons

Review needs: autosave alone cannot preserve experiments for comparison; players
need to revisit earlier conditions and try a variation without losing a saved result.
Implemented: a bounded 12-entry notebook with names, portable replay export, physical
outcome summaries, two-run comparison tables and explicit open/fork actions. Worker
history review reconstructs any recorded tick using authoritative commands, retains
the full source while moving backward/forward, and branches on successful edits or
resumed playback. Storage quota failures give an export path; imports never trust
saved summary values for simulation or progress. Notebook controls pause time.
Validation: actual-WASM history tests verify exact return to the original endpoint,
removal/restoration of later placements, branch commands and atomic rejection of
invalid seeks. Notebook tests cover persistence, physical comparisons, corrupt data
and capacity/storage failures. The browser regression saves, compares, reviews,
forks and reloads checkpoints through the worker and local storage.

### 105 — Smooth close-up cameras and bounded rendering work

Review needs: following used unsmoothed worker positions; large sprites hit hardware
point-size limits; RAF jitter could unnecessarily skip frames; moon guidance and
star selection needed coverage as controls became more capable.
Implemented: camera tracking, planet motion and hit testing share interpolated body
positions. Camera transitions follow moving targets; Fit and zoom animate, manual
navigation cancels old motion. Instanced WebGL 2 quads replace size-limited points
while retaining three scene draw calls and reusable buffers. Tiny distant worlds
skip expensive surface noise. A phase-based render clock tolerates RAF jitter and
supports 60/120-Hz displays. Moon guidance updates with mass/host limits, unsupported
slingshot burns are hidden, star selection is safe and gravity readings use the
correct replay softening. FPS data includes camera/DPR/body counts in bug reports;
returning from the background clears obsolete frame samples.
Validation: 117 headless tests pass, including smooth tracked positions, wrapped
rotation, jittered 60/120-Hz cadence, moon-region validity and safe star inspection.
The 64-body WASM benchmark improved from 289.7 to 191.8 ms per 2,048 ticks on this
x86_64 machine (34% less simulation CPU time); snapshots cost about 259 microseconds.
These are CPU measurements, not an iPhone/iPad GPU frame-rate claim. Browser release
checks compile the new shaders and capture moon-scale and notebook screenshots;
on-device ?fps=1 remains the way to establish actual Apple-device performance.

### 106 — Complete the interaction review and release runbook

Review needs: hiding direct placement also hid Undo in formation missions; the moon
challenge required unnecessary navigation to its own tools; removed bodies left
some journal entries without a location; contributor guidance lagged behind the
expanded scenario and device-performance workflow.
Implemented: Undo remains available independently of placement, the moon challenge
selects/follows its giant and opens moon creation, and resonance generation starts
at 16× so capture can develop within a short watching session. The speed control
tracks worker state. Version 3 journal entries retain positions after escape or
stellar absorption, allowing camera focus on historical outcomes. Updated the
release runbook with 44 campaign fixtures, 32 seeded sweeps and a repeatable real
Apple-device performance procedure.
Validation: the full graphics-independent gate passes: formatting, Clippy, native
physics/campaign/replay tests, release WASM build, artifact checks and 118 Node tests.
The new event regression verifies a removed escaping body's location and exact
reconstruction. Browser coverage verifies Undo through the formation UI; the final
release continues through shader, interaction, viewport and exact-artifact Pages gates.

### 107 — Make satellite resonance directly explorable

Review needs: the resonance detector supports moons, but players lacked an authored
satellite example and moon phase/speed controls for constructing their own variations.
Implemented: Clockwork moons, a 2:1 satellite pair with a focused giant camera;
starting-point metadata selects useful playback speeds and opens resonance readings.
Moon creation now exposes initial angle and speed independently of orbital direction
and axial spin. Existing moon-family starting points also focus their host.
Validation: the satellite pair develops observed libration by four years in actual
WASM and keeps both moons bound with a bounded angle through 40 years in the native
recipe gate. Its saved commands reconstruct the same outcome. Browser engine tests
verify satellite libration in Chromium, Firefox and WebKit using the shared recipe.
The phone browser profile now uses DPR 3 and the tablet DPR 2; the performance
regression checks the high-quality canvas cap of DPR 2. These exercise retina
coordinate/rendering paths without presenting CI emulation as physical hardware.

### 108 — Correct satellite visibility after reviewing rendered artifacts

Review needs: actual close-up screenshots showed the exaggerated giant covering
its inner satellites. Inertial trails also obscure local orbital motion, and the
notebook's expanded timeline pushed saved-checkpoint feedback below the phone fold.
Implemented: smoothly taper radius exaggeration to near physical proportions at
satellite scale while preserving overview styling and collision volume growth.
Following a host uses parent-relative moon trails and up to eight local orbit guides;
individual body focus still offers a detailed globe. All guides fit an explicitly
bounded line allocation. Notebook save feedback appears immediately below Save;
timeline review is expandable. Timing resets on history replacement so imported
years cannot inflate reported tick throughput.
Validation: 123 headless tests pass, including giant-versus-inner-moon screen geometry,
parent-relative trails and parent changes, worst-case guide/impact buffer capacity,
and timing from a restored checkpoint. Release 106 passed the full browser and
Pages gates; its desktop/phone moon and notebook screenshots directly motivated
these corrections. The updated release repeats those screenshots and retina checks.

### 109 — Repair the nested moon-control browser regression

Review needs: release 107's browser run matched both Create a moon and the newly
nested Orbit phase & speed summary, making the existing strict selector ambiguous.
Implemented: target the moon panel's direct summary explicitly, preserving the full
retrograde-moon and independent-spin interaction test across all seven viewports.
Validation: release 107's other 160 browser checks passed, including native-WASM
satellite resonance in all three engines and retina FPS/DPR checks. The failure was
isolated to this duplicate selector in each viewport. The corrected test and the
satellite-visibility changes run through the unchanged full release gates.

### 110 — Keep unresolved satellites visible on retina displays

Review needs: the corrected satellite-scale screenshots exposed the real tiny
moons, but their subpixel shaded disks were difficult to pick out against orbit
lines. Physical proportions should not make moving satellites disappear visually.
Implemented: unresolved bodies use a minimum six-CSS-pixel sprite with brighter
simple shading. Resolved planets retain procedural surfaces and mass-based growth;
physical contact radii, trajectories and all simulation rules are unchanged.
Validation: reviewed the corrected desktop and DPR-3 phone moon/notebook artifacts.
The viewport, gesture, history and resonance checks passed apart from the already
repaired selector. Static artifact checks pass; the final browser run compiles and
captures this small visibility adjustment with the existing graphics gates.


### 111 — Trustworthy moon interventions and observation frames

Review needs: fix star-relative moon burns, false eccentric labels, lost resonance
observations after spin edits, stale satellite membership and pinch continuation.
Implemented: version 4 rules with host-relative prograde/retrograde burns;
separate current and origin parents with release/transfer events; satellite calm
criteria, precise masses, day/km readings; authoritative burn capability; signed
launch previews; continuous one-finger pan after pinch. Version 1–3 replay physics
and command semantics remain available. Ten new development cycles are tracked
in docs/DEVELOPMENT_CYCLES.md, independently of these smaller commits.
Validation: native suite passed before the added regressions; all eight targeted
satellite/resonance tests, clippy, production WASM build, web contracts and 126
Node/WASM checks pass. Browser gates run on the pushed revision in Actions.


### 112 — Bounded scientific histories and comparison reconstruction

Review needs: record orbital changes independently of render cadence, inspect
impacts across time, compare equal ages, and stop playback at important events.
Implemented: tick-based mass/axis/eccentricity/period and resonance observations;
256-sample decimation and 256-event history caps; impact before/after orbit data;
explicit WASM history requests; worker original-run and equal-age comparison
reconstruction; optional pause/slow event policies. Histories are absent from
normal animation snapshots. The next delivery wires these capabilities into UI.
Validation: clippy, 13 interaction/satellite/resonance regressions, two history
conservation/replay/bounds tests, production build and 128 Node/WASM checks pass.


### 113 — Encounter observatory, preserved branches and equal-age comparisons

Review needs: expose the history engine through a usable observation flow; keep
original runs before branching; make comparisons independent of endpoint age.
Implemented: mobile Observe tab; orbital and resonance graphs with gaps for
removed/transferred bodies and wrapped angles; before/after encounter navigation
and orbit overlays; event pause/slow controls; automatic durable original saves;
worker-reconstructed equal-age comparisons and edit differences. Unchanged
history stamps avoid repeated large transfers. Starting-point recipes use current
moon rules, and 24 current-version campaign fixtures supplement legacy coverage.
Validation: full native suite and current campaign/recipe fixtures pass; production
build, web contracts and 154 Node/WASM checks pass. Added a browser workflow that
changes a burn before an impact, preserves the original and compares both runs.
Actions for 111 found two old formatting expectations across seven viewports
(153 browser checks passed); assertions now verify numeric eccentricity and the
new precise mass format. Histories also work for restored older rule versions.


### 114 — Challenge reasoning, comparative lessons and optional mastery

Review needs: show why a challenge is not progressing, teach resonance evidence
before an empty-system puzzle, and reward deliberate efficient solutions.
Implemented: authoritative recovery/observation feedback and optional economy /
restraint mastery for garden, assist, moon and resonance challenges; three staged
hints; real WASM comparisons of winning/near-miss garden, flyby and resonance
examples with graphs and readable starting conditions. Examples preserve the
active challenge. Mastery persists through discoveries and portable backups.
Validation: clippy, both native assessment tests against actual campaign outcomes,
production build, web contracts and 155 Node/WASM checks pass; focused progression
and backup checks also pass after integration. Added a browser example-study flow.


### 115 — Varied seeded systems with population outcome gates

Review needs: improve formation/event timing, vary resonance geometry, retain
same-seed experiments and validate more than finite numbers.
Implemented: a new replayable GenerateSystem command keeps older Generate macros
unchanged; compact nurseries, correlated flyby timing, star-aware moon regions
and variable resonance masses/radii/torques. Style-specific controls expose useful
parameters, remember settings and offer same-seed restart and named saves. Native
sweeps cover all five styles, tuning/regression/fresh validation seeds and star /
count / disorder boundaries; failures retain reproducible reports in Actions.
Validation: 120 native scenarios pass mass, finite-state and history bounds;
all three core seed sets form nursery worlds, preserve calm systems and moons,
and produce chaos escapes. Resonance librates in 12 of 16 core cases after 120
years. The same 120 replays match WASM identities, parents, masses and trajectories
within 1e-8. Both generator tests, clippy, build/contracts and 157 Node/WASM checks
pass. Observatory and lesson browser releases 113 and 114 are deployed successfully.

### 116 — Three impact regimes with conserved remnants

Review needs: make collision geometry and energy change the outcome without
breaking old experiments or awarding formation for smashing an existing planet.
Implemented: rules version 5 adds grazing survival and bounded disruption for
solid bodies, preserves gentle merging and stellar/giant accretion, and records
retained material, orbit/radius changes and remnant identities. Equal-and-opposite
impulses conserve momentum; unresolved spin carries angular momentum; a signed
orbital-energy ledger records the resolved change separately from impact heat.
Versions 1–4 preserve their contact rules. New outcomes appear in encounter pause,
observation details, counters, sound and visual effects. Current campaign fixtures
include the now-failing disordered garden and a second successful protected seed.
Validation: focused tests cover three regimes, unequal masses, saturated capacity,
material/mass/momentum/angular conservation, fast crossings and near misses.
Four/eight/sixteen-substep moon integration converges with bounded position error.
Full native suite, the 120-case native/WASM population matrix, production build,
web contracts and all Node checks pass; browser acceptance remains an Actions gate.

### 117 — Discoverable impact experiments and refinement checks

Review needs: new collisions must be reachable through starting points; examples
must use current physics; a regime must not depend on a lucky integration step.
Implemented: all eleven starting points and comparative lessons now use version 5.
Added a glancing encounter with two surviving rocky worlds and revised the
head-on example to explain fragmentation and falling remnants. Recipe validation
reconstructs the recipe's declared version instead of silently using the default.
Validation: every recipe produces its advertised result and replays exactly;
grazing survival agrees at four, eight and sixteen substeps. Native collision
checks, focused WASM/challenge tests, production build and web contracts pass.

### 118 — Filter history before crossing the worker boundary

Review needs: opening one chart copied every body's historical readings, creating
avoidable serialization and main-thread allocation at the 64-body limit.
Implemented: Rust emits only the selected body/pair series, with a catalogue for
switching subjects. Immutable timeline review uses the equivalent bounded view.
Selection changes request the appropriate series; ordinary snapshots stay small.
Validation: a real 64-body WASM history matches the cached-review projection for
valid, default and missing subjects; each frame contains at most one body/pair,
the message stays below 350 KB and below one fifth of the full history. Clippy,
build/contracts and eleven focused history/runtime tests pass.

### 119 — Sustained device scenarios and portable timing evidence

Review needs: make the mobile performance target reproducible while separating
paused/hidden cadence from running quality and retaining the user's experiment.
Implemented: View offers 64-world, moon-tracking and impact/chart stress scenarios,
a five-minute active-time recorder and JSON export with exact conditions, device,
quality, frame percentiles, draw CPU and tick throughput. Fixed histograms bound
memory; pauses/hidden time are excluded; system replacement ends a recording.
Preparing a scenario saves the original in the notebook before mutation. Added
browser acceptance and representative observation/lesson screenshot captures.
Validation: recorder tests cover five active minutes, hidden gaps, bounded storage
and long-frame overflow. Production build, contracts and the complete Node/WASM
suite pass, including all 120 generated systems. Physical iPhone/iPad sustained
60 FPS remains a device measurement; software CI does not claim to prove it.

### 120 — Actual-mass placement affordability

Review needs: a low-mass world could be rejected by the browser because the
kind's default mass cost exceeded the remaining matter, although Rust accepts it.
Implemented: placement validation uses the chosen mass, authoritative mass limits
and remaining budget. Restored fixed-mass rules retain their original cost path.
Validation: range, actual-cost and legacy-cost regressions pass alongside existing
launch-field tests; production build and web contracts pass.

### 121 — Frame-aware scene and resonance readings

Review needs: close moon views retained a stellar-zone key, mobile moon counts
were hidden in the footer, and unrelated body transfers broke pair graphs.
Implemented: the scene key describes the followed moon family at local scale,
shows the stellar band only when it intersects the view, and otherwise identifies
the system view. Pair histories use their pair as the continuity reference.
Validation: camera-context cases cover local moons, absent and visible stellar
bands; graph regressions retain continuity through unrelated host changes.
Production build/contracts and focused camera/observation tests pass.

### 122 — Preserve tracking through selection taps

Review needs: pointer-down immediately cancelled follow, making inspection while
watching a moon unnecessarily disruptive; a delayed drag could jump backward.
Implemented: taps retain tracking. A real drag or pinch takes camera control,
using the current tracked center when the gesture crosses the movement threshold.
Validation: tap/follow, moving-camera drag and pinch-to-pan regression tests pass;
production syntax, asset and DOM contracts pass.

### 123 — Watch an orbit at a readable pace

Review needs: fast system playback makes small satellite orbits difficult to
inspect, and returning from warp requires several unrelated controls.
Implemented: a shared speed catalogue adds 1/16× playback. Watch this orbit
chooses the fastest supported speed giving about eight seconds per orbit when
possible, follows the selected body and runs. Moon periods use their host frame.
Validation: orbital timescale boundaries and supported-speed selection pass with
real worker regression tests; production contracts verify the new controls.
Physics timestep and replay format are unchanged.

### 124 — Compare all impact outcomes without losing old notebooks

Review needs: experiment summaries still counted mergers alone after introducing
grazing and disruption, hiding meaningful differences between two runs.
Implemented: notebook cards and comparison tables include grazes and disruptions.
Existing saved summaries migrate missing counters to zero while preserving replays
and the validation of their existing fields.
Validation: portable checkpoint round-trips, old-summary migration and impact
comparison regressions pass; browser row expectations and production contracts
match the eleven displayed metrics.

### 125 — Compare branches at a chosen shared age

Review needs: endpoint-only comparisons obscure the onset of divergence and a
bare edit count does not explain which conditions changed.
Implemented: a shared-age slider reconstructs both experiments at the requested
tick. A readable difference list shows starting conditions and recorded edits up
to that age, with bounded output. Stale replies remain guarded by request order.
Validation: real WASM comparisons omit future placements, reject invalid ages and
leave the active experiment unchanged. Difference-list tests, build and web
contracts pass alongside the existing observation and notebook checks.

### 126 — Show the evidence needed for resonance

Review needs: the panel reported a near ratio without explaining remaining
observation requirements or why reversed orbital directions are absent.
Implemented: pair readings expose duration in outer-period units, angle reversals,
eccentricity and bounded-swing requirements, plus the detector's neighboring
prograde 2:1 / 3:2 / 4:3 scope. Detection is described as evidence, with the
existing authoritative criteria and saved simulation results preserved.
Validation: near-ratio cases cannot display capture evidence; missing duration,
eccentricity and reversals are explained. Focused tests and build/contracts pass.

### 127 — Independent axial rotation controls and readings

Review needs: reversed orbital motion and reversed spin were easy to confuse,
and the two spin buttons gave no numerical indication of the result.
Implemented: the inspector shows axial direction, rotation period and its sense
relative to the orbit. Players choose turns per year, spin either way or stop
rotation using the existing conserved-spin command.
Validation: clockwise orbital cases distinguish same/opposite axial sense; zero,
invalid and boundary rates are covered. Reading tests and build/contracts pass.

### 128 — Make earned mastery visible across sessions

Review needs: optional mastery survived in the profile but players could not see
which completed challenges had earned it after moving to another challenge.
Implemented: challenge selection displays named Economy / Restraint medals and
the collection includes the total. Existing completion/unlock rules are retained.
Validation: profile/backup regressions and production contracts pass. Added a
browser persistence flow covering the collection and challenge map after reload.

### 129 — Turn a studied lesson into a playable experiment

Review needs: lesson comparisons ended at explanation, with no direct route to
try changing their starting conditions.
Implemented: Try this setup reconstructs the selected arrangement at year zero
under its actual challenge rules. It preserves the current run in the notebook
before import; future edits/completion are excluded, and unlocks are checked.
Validation: all six real WASM lesson setups start incomplete at tick zero with
their intended bodies. Future edits are excluded without mutating the example.
Build/contracts pass; added browser original-preservation and playable-setup flow.

### 130 — Account for escaped bodies and disk energy

Review needs: ejections made conservation reports incomplete, and the population
sweep exempted escaped systems from its momentum check.
Implemented: escape momentum/angular/energy ledgers and a disk-energy ledger feed
a native/WASM balance report, also included in exported bug reports. Sweep gates
now require momentum and angular conservation for every case, including escapes.
Balances describe intervals between external edits; older contact ledgers are
explicitly marked incomplete. Trajectory rules remain unchanged.
Validation: native escape/migration balances conserve mass, momentum and angular
momentum, with bounded resolved-energy error and exact replay reconstruction.
All 120 native/WASM population cases pass the stronger gates. Build/contracts and
clippy pass. Browser run 123 passed 196 checks; its sole failure was the new phone
screenshot fixture clicking a hidden Sculpt control. The fixture now opens that tab.

### 131 — Refine close-encounter integration, not only isolated orbits

Review needs: timestep checks covered moon orbits and impacts but not the
strong gravitational encounter at the center of the slingshot challenge.
Implemented: the authored gravity-assist fixture now runs with four, eight and
sixteen substeps. Its escaping outcome, momentum/angular balance and resolved
energy are checked independently of rendering and playback batching.
Validation: all three resolutions produce the assisted escape; relative energy
error stays below 0.001 and the finest run reduces it below 40% of the production
step's error. The complete native workspace suite passes with the new ledgers.

### 132 — Keep device recordings tied to one workload

Review needs: changing speed, quality or viewport silently mixed unlike workloads;
a previously prepared scenario could mislabel a later current-system recording.
Implemented: reports include the exact build and playback speed, scenario identity
is tied to its simulation generation, and workload-setting changes finish a clear
partial report. Preparing a stress scenario clears event auto-pausing. Navigation
and observation remain part of the intended test; paused time stays excluded.
Validation: finished reports remain immutable under later frames. Added browser
quality-change coverage; device/worker tests and production contracts pass.

### 133 — Preserve encounter controls during live observation

Review needs: advancing the timeline rebuilt unchanged encounter buttons each
second, allocating DOM nodes and potentially losing keyboard focus mid-inspection.
Implemented: the encounter list refreshes only when events, timeline generation
or Before/After availability change. Event detail changes still invalidate it.
Validation: signature regressions cover time progression, boundary availability
and changed impact details. Added a browser DOM-identity check spanning the real
refresh interval; observation tests and production contracts pass.

### 134 — Separate creation previews from observation

Review needs: the rendered chart view showed a creation ghost beside one actual
world, while three narrow inspector buttons wrapped into crowded columns.
Implemented: launch ghosts and dashed paths appear while placing or editing launch
fields. Observation views show actual bodies. Inspector actions use readable
labels in two columns, retain explicit accessible names and disable unavailable
actions until an appropriate body is selected.
Validation: build/DOM/style contracts and existing input/preview tests pass.
Representative chart screenshots will verify the resulting composition in CI.

### 135 — Readable chart units and honest empty states

Review needs: the screenshot review found tiny axis labels and no visible metric
title; clearing a graph left its previous accessible range description in place.
Implemented: larger labels, a visible metric/unit title and additional chart
padding improve small-panel reading. Empty charts display an observation prompt
and replace the accessible description instead of retaining stale measurements.
Validation: graph geometry/continuity tests and production contracts pass. Browser
checks now cover empty accessible descriptions and populated chart metric labels;
CI captures both desktop and phone scientific-reading layouts.

### 136 — Cover every UI controller in headless DOM contracts

Review needs: static DOM validation still inspected app.js alone after observation,
lesson and generator controls moved into their own modules.
Implemented: the build gate checks static lookups in every web module, supports
both quote styles and direct getElementById calls, and names the offending module.
Duplicate IDs and accessible label references remain required gates.
Validation: mutation cases with a missing separate-controller element fail as
expected; the actual production DOM and all controller references pass.

### 137 — Synchronize the public guide and release design

Review needs: README, in-game help and the design overview still described only
mergers and manual original preservation, despite the completed feature work.
Implemented: documentation now covers current collision regimes and limits,
automatic branching, histories, shared-age comparisons, playable lessons, mastery,
moon/spin navigation, device recording and strengthened headless validation. The
old iteration-110 plan is explicitly retained as historical review evidence.
Validation: the complete verification command passes 79 native and 198 Node/WASM
tests, including the 120-system outcome/parity sweep, formatting, clippy and web
contracts. Actions browser acceptance, screenshot review and published hash
verification remain final release gates.

### 138 — Preserve reviewed histories through pause and Undo

Review needs: final source review found a missing block around playback cache
invalidation; pausing while reviewing cleared observations while retaining the
original replay. Undo/Rewind from that point also bypassed automatic preservation.
Implemented: only resuming playback invalidates the cached future. Reviewed Undo
and Rewind save the original before editing, using the same durable branch path.
Validation: a new real-WASM regression first reproduced the lost cache, then
passed after the fix, including filtered history and return to the endpoint.
Added browser reviewed-Undo preservation; full Node/WASM suite and web contracts
are rerun for this release correction.

### 139 — Return playable lessons to the mobile editing controls

Review needs: browser run 129 passed 208 checks but its phone lesson flows could
not reach the notebook because they remained on the challenge tab after Try setup.
Its separate screenshot-tab failure was already corrected in iteration 130.
Implemented: trying an example now opens Sculpt, making its conditions and saved
original immediately reachable on phones. The browser flow asserts this state.
Validation: all 199 Node/WASM tests passed after the timeline correction. Build
and all-controller DOM contracts pass for this mobile handoff. The final Actions
run remains responsible for full browser and deployed-artifact verification.

### 140 — Keep slow orbital playback visually continuous

Review needs: final timing review found that 1/16× produces fewer physics ticks
than worker snapshots; repeated snapshots reset the interpolation endpoints and
could make slow orbital watching appear to step. Selection also retained a cached
orbit path until another simulation snapshot arrived.
Implemented: rendering retains two distinct physics samples and skips redundant
geometry/trail work between them. Edits, pause and timeline replacement still
refresh samples. Selecting a body immediately invalidates its orbit/gravity caches.
Validation: a headless slow-playback sequence with repeated transport snapshots
retains the correct intermediate position and reacts to edits and replacement.
Motion/input/geometry tests and production contracts pass; no physics rules change.

### 141 — Close the ten-cycle review record

Review needs: preserve a clear mapping from the ten requested loops to their
implementation commits, validation evidence and remaining scientific limits.
Implemented: the cycle log closes all ten work lists, records the 64-body benchmark
and payload, and links the authoritative combined Actions result. It separates
future tidal/resonance investigations and physical-device measurements from the
delivered model. No additional game behavior changes in this record.
Validation: the design audit confirms all 141 continuous iteration records.
Native, WASM and focused presentation evidence is recorded in the cycle log; the
combined CI must pass browser and public artifact checks before publication.

### 142 — Land phone observation on the actual graph

Review needs: the newly rendered phone capture opened Observe above the graph,
showing inspector controls while the chart remained below the panel. The initial
body selector also said The star while its inspector still requested a selection.
Implemented: Observe scrolls its own panel to the analysis section, metric and
subject selectors share a compact row, and the initial/removed selection resolves
to the star. Desktop and phone capture checks require 95% chart visibility.
Validation: production DOM/style/asset contracts pass; browser acceptance now
checks the initial star reading and actual chart viewport coverage. No physics or
replay changes; final combined CI validates this screenshot-driven correction.

### 143 — Fit the complete chart inside the phone observation panel

Review needs: the viewport gate measured 90.7% chart visibility after the landing
fix, leaving part of the time axis clipped on the representative phone.
Implemented: a 112-pixel chart-height ceiling fits the mobile observation panel
while preserving its SVG aspect ratio and larger labels. Desktop intrinsic chart
height already falls below this ceiling. The 95% visibility assertion is retained.
Validation: build/style/DOM contracts pass. The prior CI run passed 238 other
browser checks; the final combined run must confirm the corrected viewport fit.

### 144 — Reveal selected bodies and make placement and pause explicit

Review needs: body clicks updated an offscreen inspector; launch previews depended
on disclosure focus, and rapid Run/Pause clicks reused a stale worker state.
Implemented: selection opens Sculpt and scrolls mass/rotation readings into view;
orbital detail remains available below. Placement is an explicit mode that survives
blur and ends after creation. Playback retains the latest user intent until its
worker acknowledgement, ignoring older in-flight readings.
Validation: focused input, reading, preview and delayed-acknowledgement tests pass.
Browser regressions check actual draw instances with closed disclosures, tapped
planet statistics in the viewport, and settled pause behavior with delayed replies.

## Review after the reported interaction and debris failures

- [x] Reveal body statistics, independent placement previews and reliable pause intent (144).
- [x] Remove the dense-system lifetime cap; retain bounded, responsive replay reconstruction (145).
- [x] Re-review navigation and long experiments; stable controls, visible launch sites and less wasted simulation work (146–147).
- Release gate: native/WASM regressions, browser screenshots and published asset hashes must pass in [Actions](https://github.com/reaperhulk/celestialsculptor/actions/workflows/verify.yml) before publication.

### 145 — Keep dense systems alive and reconstruct them responsively

Review needs: four debris belts exhausted the cumulative pair-work allowance near
year 35. Raising the allowance alone would make long restores block worker input.
Implemented: body count no longer shortens an experiment's 600-year age range.
Native and WASM reconstruction share an incremental command cursor; the worker
yields between small batches, reports progress, and keeps the old state until
success. Pause cancels reconstruction; reset cannot be overwritten by stale work.
Validation: a real 48-fragment sandbox runs through 60 years at 16x, beyond the
old work threshold, and reconstructs exactly. Timed edits, multiple chunk sizes,
progress acknowledgements, cancellation and replacement have native/WASM coverage.

### 146 — Continue the review with stable inspection and visible launch sites

Review needs: live inspector refreshes still replaced disclosure nodes, losing
keyboard focus. A launch preview could remain offscreen after navigating to moons.
Implemented: an inspector controller keeps its DOM and open details, changes only
updated readings, and uses consistent quantity formatting. Editing launch fields
reveals an offscreen launch site; ordinary navigation keeps its camera position.
New experiments leave placement mode.
Validation: placement-boundary checks pass and browser coverage retains the same
focused disclosure node while physics advances. Existing body-tap and closed-form
render checks remain release gates. Next review: measure and remove unnecessary
per-tick sandbox objective evaluation without changing outcomes.

### 147 — Close interaction regressions and reduce unnecessary simulation work

Review needs: browser run 144 found eccentricity hidden inside the new details and
a camera toolbar overlapping the initial planet on the smallest phone. A reviewed
timeline also delayed playback intent until after original preservation. Sandbox
steps evaluated nonexistent challenge goals and full orbits inside the escape boundary.
Implemented: eccentricity stays visible, short-phone camera tools sit above the
planet, and playback intent is immediate even while preserving a reviewed branch.
Superseded playback preparation cannot resume the simulation. Sandbox objective
evaluation is skipped and only bodies beyond the escape boundary need escape-orbit
calculations; physical integration and challenge rules remain unchanged.
Validation: native/WASM parity, conservation, generated systems, long debris runs,
replay cancellation and stale-intent regressions are included in the full headless
gate. Local WASM medians for 2,048 ticks changed from 5.32/55.89/210.47 ms to
4.85/50.25/201.80 ms at 8/32/64 bodies; these are host CPU timings, not device FPS.
The browser gate retains real planet picking, visible statistics, draw-instance
checks, delayed pause acknowledgements and long dense restores.

### 148 — Preserve saved experiments during long startup reconstruction

Review needs: incremental startup restoration leaves a temporary world in memory;
a periodic save during that interval could overwrite the saved long experiment.
Implemented: autosave waits for startup and active reconstruction to finish and
rechecks the boundary after export. Startup keeps editing and playback disabled
until the saved world is installed; manual replay reconstruction remains cancellable.
Backgrounding an already-paused restore does not cancel it. Launch-site framing
also accounts for narrow canvas aspect ratios instead of using radius alone.
Validation: the real dense-restore browser regression accelerates the autosave
interval and records every primary-save write, requiring all saved endpoints to
retain at least the original forty years. Projection tests require revealed sites
to fit portrait, narrow desktop and wide canvases at different angles. Full local native/WASM verification is
retained, with browser and deployment validation in the final Actions gate.

### 149 — Keep visibly separate surfaces during physical near misses

Review needs: a player capture showed giant globes and rings visibly intersecting
while their much smaller contact radii remained separated. Visual magnification
was independent of nearby bodies and the shader imposed an oversized minimum quad.
Implemented: a bounded, allocation-stable sizing pass limits local magnification
using physical contact gaps and the current projected, interpolated positions.
Crowded rings fade, picking uses the rendered solid radius, and small bodies retain
their requested silhouette inside a minimum raster quad. Isolated worlds keep
the existing detail and mass-growth scaling; no physical sizes or orbits change.
Validation: headless geometry sweeps cover close giant passes across zoom, tilt,
angle and viewport size, plus mixed 64-body populations, interpolation and growth.
A browser test examines the vertices actually sent to WebGL, checks separated
giant surfaces and selection, and records desktop/phone screenshots for review.
All 211 Node/WASM checks pass locally. The new 64-body sizing pass measured
0.028 ms per frame on this host; physical-device frame rates remain separately measured.

### 150 — Vectorize exact gravity and establish the larger-system roadmap

Review needs: the user wants hundreds or thousands of mutually gravitating bodies;
the direct gravity and collision loops are quadratic, and a compiler flag alone
did not improve complete tick throughput in a controlled comparison.
Implemented: the WASM release uses explicit f64x2 gravity for two pairs at a time,
preserving summation order, pair symmetry and double precision. A separate scalar
build provides an Actions differential gate and alternating warmed performance
report. The scaling design orders contiguous hot storage, swept collision search,
controlled tree gravity, transport/render budgets and real-device qualification.
The live cap remains 64 while those milestones are developed and measured.
Validation: the initial whole-engine probe measured 1.19x/1.24x throughput at
32/64 bodies, with matching snapshots. The repeatable gate passed 380 exact
comparisons locally and measured 1.24x/1.26x throughput. It checks exact snapshots,
ledgers, histories and replays across campaign/seeded fixtures, recipes, forty-year
resonant moons, legacy rules and vector tails. Existing native, WASM and browser
physics gates also exercise the production artifact; timings remain informational.

### 151 — Gate ARM64 SIMD and make first-frame selection reliable

Review needs: phone-focused optimization needs ARM64 execution evidence; the
browser release also exposed selection before a new body's sizing frame and
viewport-dependent wheel timing in the close-giant regression.
Implemented: a required Apple Silicon job runs native/WASM rules, scalar/SIMD
differential benchmarks and WebKit recipe execution, with an architecture assertion
and separate artifacts. The design explains WASM-to-NEON lowering. Picking retains
its minimum hit area before sizing data exists. Browser input checks wait for the
placed body and each zoom response instead of assuming three queued gestures.
Validation: a headless regression selects new bodies with absent/non-finite sizing
data; existing geometry and input checks remain. ARM64 and full browser validation
run in Actions before Pages publication. Desktop ARM timings remain distinct from
the required sustained iPhone/iPad performance measurements.

### 152 — Respect phone wheel scaling in the close-pass check

Review needs: the phone browser converts a wheel event into a 9.5% zoom change;
the regression incorrectly required 10% and failed despite visible separation.
Implemented: wait for a measurable 5% response and allow sixteen bounded gestures
to reach the same close-pass framing. Keep the rendered separation and picking
assertions unchanged.
Validation: release 151 passed all native/ARM64/WASM checks and 275 browser tests;
its only failure was this wheel assertion. The corrected test runs in the full
Actions release gate, including phone and tablet viewports.

### 153 — Cull separated swept collision paths

Review needs: phase profiling at 64 bodies found collision search cost 47 µs per
tick versus 29 µs for SIMD gravity. Exhaustive narrow-phase work dominated.
Implemented: reusable swept AABBs and a deterministic plane sweep produce sorted
candidate pairs. Narrow-phase arithmetic and resolution order stay unchanged;
contacts rebuild the index after every mutation. Small systems retain direct
search. Derived scratch storage is excluded from saves and physical equality.
A reusable package comparison script checks exact results against an older WASM.
Validation: release native suite passed; 300 randomized swept candidate sets omit
no true narrow-phase contacts. 380 complete WASM checkpoints match iteration 151
exactly. Alternating warmed medians on this x64 host improve 32 bodies from
44.15 to 28.30 ms and 64 from 170.29 to 88.89 ms per 2,048 ticks (1.56x/1.92x).
Eight-body timings remain essentially unchanged. Device and CI timings follow
separately; this is not an iPhone FPS claim.

### 154 — Reuse contiguous force storage and unchanged accelerations

Review needs: fixed 64-element force arrays block scaling; the final force of one
physics tick is recomputed at the identical positions at the next tick's start.
Implemented: reusable separate x/y/mass arrays feed contiguous WASM vector loads.
Acceleration storage grows with live bodies. A bitwise position/mass/softening
cache reuses identical forces, including after velocity-only edits, while changed
positions, masses, order, count or softening trigger recomputation. Saves contain
physical state only. Four integration substeps and exact addition order remain.
Validation: 380 full reference checkpoints remain bitwise identical to iteration
153; all 212 Node/WASM tests pass. Warmed whole-engine medians improve another
8.97% at 32 bodies and 6.11% at 64 (89.87 to 84.69 ms / 2,048 ticks), with no
meaningful eight-body change. Cache invalidation is tested independently against
fresh direct forces after edits, removal, reordering and softening changes.

### 155 — Measure hierarchical gravity against an exact oracle

Review needs: SIMD still leaves quadratic gravity work. A tree must earn its
crossover and preserve tidal behavior and conservation before entering gameplay.
Implemented: a flat deterministic binary spatial tree exchanges symmetric cell
forces from a second-order potential expansion, with matching tidal terms. The
star and nearby leaves remain direct. Bounded median splits handle coincident
points. An isolated WASM GravityProbe and scaling harness compare 64–8,192 bodies,
sparse/clumped distributions, opening criteria, force errors and conservation.
The candidate is not yet selected by the live engine.
Validation: randomized native force/conservation tests pass, including degenerate
positions. WASM sweeps match exact scalar/SIMD forces and retain normalized force
and torque residuals below 1e-12. At opening 0.35, the unoptimized tree is slower
at 64–512 bodies, roughly breaks even at 1,024, and reaches 3.45x/3.65x at 4,096
sparse/clumped bodies. Timings include tree construction. Error is measured without
a dominating star. Next need: vectorize spatially contiguous leaf interactions;
current scalar leaf work is the main obstacle to an earlier crossover.

### 156 — Pack and vectorize tree leaves; isolate benchmark code

Review needs: scattered scalar leaf interactions dominate the first tree candidate.
Its measurement-only WASM exports also exceeded the production download budget.
Implemented: reorder leaf x/y/mass arrays into reusable contiguous spatial storage
and share the exact f64x2 row kernel between direct gravity and tree leaves. Keep
cell force propagation symmetric. Benchmark exports now require a Cargo feature;
the harness builds a separate temporary package and never changes the live artifact.
Validation: force-error and conservation gates pass after vectorization. At opening
0.35, 4,096-body force throughput reaches 7.46x sparse / 8.84x clumped versus direct
SIMD, up from 3.45x/3.65x; 8,192 reaches 14.27x/15.93x. A tighter opening of 0.2
also improves at large counts (3.46x/4.82x at 4,096). Production WASM is 486,312
bytes and again passes the existing 512,000-byte cap; measurement code is excluded.
These are force timings, not whole-engine or physical-device results.

### 157 — Bound render work while drawing thousands of physical bodies

Review needs: fixed point/sizing buffers and quadratic ID cleanup would fail after
raising physics capacity; drawing every 192-point trail would exceed line storage.
Implemented: grow and reuse CPU/GPU instance buffers, sweep projected silhouette
bounds for large populations, cache coordinates once per sizing pass, cull offscreen
instances, and use a Set for live-ID cleanup. Trails use a stable sample with a
fixed total budget and retain the selected body's full path. Every physical body
still renders and remains pickable; the sample only limits historical trail lines.
Validation: headless tests exercise 8,192-body sizing under reversed ordering,
selected trail retention, the global line budget, and allocation reuse. Existing
close-pass, moon-frame, appearance and vertex-bound checks pass. Browser rendering
remains gated by Actions, including the prior close-giant phone regression.

### 158 — Enable versioned large swarms with bounded worker slices

Review needs: force and render kernels now scale, but generation, replay limits,
worker batch duration, snapshot cost and history storage still assume small worlds.
Implemented: rules 6 sandbox supports up to 8,192 bodies; historical rules and
missions retain 64. Generate a swarm with fixed total mass and volume-derived
radii at increasing resolution. Every particle exerts gravity. Above 511 bodies,
the live solver uses the measured mutual tree with conservative opening 0.25;
smaller systems retain direct SIMD. Worker work yields after a six-ms budget at
tick boundaries, retaining debt; reconstruction yields between ticks. History is
bounded by 65,536 readings, inspector menus by 256 entries plus the selected body,
and large snapshot cadence is reduced. Existing saves remain reproducible.
Validation: native suite and 419 scalar/SIMD checkpoints pass, including new-rule
campaign fixtures and large swarm checkpoints. Tests cover maximum import/generation,
atomic rejection, legacy limits, budgeted Pause, direct-solver trajectory/energy
convergence, and prograde/retrograde moons with 512 gravitating bodies. Browser
swarm/navigation coverage is added. Whole-engine host probes sustain about 269
and 108 ticks/s at 1,024 and 2,048 quiet bodies (1x requests 102.4). At 8,192,
impacts and full JSON snapshots are costly: 78–100 ms/tick and 36–39 ms snapshot
encode/parse. Next needs: incremental impact energy and compact transferred frames.
The long notebook journey gets a 60-second overall test budget; each assertion
retains its response limit. Its timeout was the only failure of the prior release,
whose close-giant phone and tablet checks now pass.

### 159 — Account for impacts and escapes in linear work

Review needs: each impact recomputes two complete quadratic energy sums, making
an 8,192-body disordered run cost about 100 ms/tick despite accelerated gravity.
Implemented: rules 6 sums kinetic terms for affected bodies and potential terms
for pairs touching those bodies. Unaffected pairs cancel. Mergers, grazing,
fragmentation and escape ledgers now need O(kN) work for k changed bodies. Earlier
rules retain the original full-sum arithmetic and rounding.
Validation: randomized affected-body edits, removal and remnant addition match
full energy differences within 1e-16. The existing collision matrix and conservation
tests pass. The same 8,192-body disordered workload falls from 99.59 to 43.56 ms/tick
(2.29x throughput), while collision/graze counts remain 2/1; 4,096 falls from
23.91 to 20.27 ms. Snapshot transport remains the next measured bottleneck.

### 160 — Transfer compact double-precision display frames

Review needs: 8,192-body full snapshots serialize around 5.5 MB, consuming tens of
milliseconds and allocating thousands of duplicated body/orbit objects per update.
Implemented: large worlds transfer a packed f64 buffer containing all twenty body
fields, with small metadata and selected-body/family orbital readings. Selection
requests fresh orbit details without changing physics. Three reusable decoded
physical frames preserve interpolation; repeated same-tick messages retain their
frame. Full snapshots remain available for replay verification, exports and analysis.
Validation: packed bodies, statuses, events and selected orbits exactly match full
WASM snapshots, including retrograde moons, spin and material. Tests verify buffer
transfer, read-only selection, malformed-format rejection, and old-frame integrity.
On this host, 8,192-body encode/decode falls from 32.07 to 1.52 ms (21.1x), with
1.31 MB transferred instead of 5.5 MB. At 1,024 it falls from 4.86 to 0.27 ms.
The whole-engine harness now reports both formats; real browser timings follow
through the large-swarm navigation and rendering gate.

### 161 — Remove avoidable worker idle time and debug download bytes

Review needs: a fixed 16-ms worker timer underuses a large-system solver that needs
one long tick per turn. Debug function names consume nearly 46 KB of the download;
serial release runs also waste time verifying and deploying superseded commits.
Implemented: schedule ready work through MessageChannel, accounting for CPU time
already spent before sleeping. Keep tick-boundary yielding and all Pause controls.
Ship WASM without its name section and archive the matching symbol-bearing module
for profiling. New pushes cancel superseded workflows; the latest commit still
requires every physics, browser and deployment-integrity gate.
Validation: scheduler tests cover accumulated debt, expensive turns and idle/pause
sleeping. The pinned binding generator supports name-section removal; the build
and existing asset integrity checks validate both outputs. Runtime budget tests
remain in place. This changes neither dt nor physical arithmetic.

### 162 — Measure a real tiled WebGPU compute candidate

Review needs: GPU acceleration must be evaluated with transfer latency and an
independent force oracle, not assumed faster from shader throughput alone.
Implemented: a tiled 64-thread WGSL kernel uses shared workgroup source blocks,
reusable storage/readback buffers, and complete upload/dispatch/map timing. A device
comparison in View settings benchmarks isolated swarms and a retrograde moon family
against exact and tree WASM forces. The live world is paused and unchanged. Required
software-WebGPU coverage checks partial tiles and numerical error; ARM64 additionally
probes Metal when the hosted runner exposes an adapter. Reports identify the adapter.
The f32 candidate remains outside live integration pending precision, long-trajectory
and cross-device replay qualification; production physics stays f64 and rendering
continues to use instanced WebGL2.
Validation: headless tests prove force probes do not edit physical/replay state,
verify imbalance/error metrics and exercise unavailable-GPU handling. Shader execution
and independent error gates run in Actions. GPU timings include readback and are
informational; software-adapter results are not physical GPU or phone measurements.

### 163 — Qualify sustained swarms and reject an unproven SIMD candidate

Review needs: short force probes can hide whole-engine regressions and browser
timer quantization. Large systems also need lifetime and physical-device coverage;
the original device recorder only prepared small worlds.
Implemented: retain the existing SIMD kernel after an output-accumulation trial
failed to improve the largest whole workloads consistently. Aggregate short CPU
timing calls above timer granularity, extend the Apple GPU sweep through 8,192,
and add five-minute 1x device workloads for 1,024, 4,096 and 8,192 physical bodies.
Update the scaling scorecard with measured gains, rejected candidates and the next
remaining bottlenecks. Add a forty-year 1,024-body headless stability gate.
Validation: the sustained swarm advances every year, remains above the tree cutoff,
stays finite, conserves mass and momentum within 1e-12, and bounds history to
65,536 readings. The local run passed in 100 seconds. Device fixtures instantiate
all requested bodies through the real WASM importer; quantized-clock tests verify
positive, accurate short CPU timings. The rejected SIMD trial passed 419 scalar
and 405 legacy checkpoints but its 8,192-body force time was 10.65 versus 10.61 ms.
The previous Apple hardware GPU run passed accuracy gates but lost at 1,024 bodies
(9.4-ms round trip versus 2.5-ms tree); the larger Metal comparison runs in CI.
The browser gate exposed an optimistic Run label before pause acknowledgement.
Show Starting/Pausing while intent is pending and expose the authoritative playback
state; retain immediate input and rapid-toggle ordering. The browser test requires
the acknowledged paused state followed by exact tick stability, and a controller
test covers late snapshots and acknowledgement order.

### 164 — Profile remaining costs and reuse collision ordering

Review needs: large-system profiling and exact before/after comparisons were
ad hoc, and the force sweep omitted the production opening of 0.25. The design's
architecture summary still described the old 64-body limit.
Implemented: add a named-WASM CPU profiler, an alternating whole-system comparison
that checks complete states, ledgers, histories and replays, and a tree tuning
probe for compile-time leaf sizes 2/4/8/16 and openings 0.25/0.30/0.35. Benchmark
specializations are excluded from the production build. Report CPU and wall times
separately and retain raw samples. Correct the architecture summary. For large
systems, reuse the previous collision sweep order with bounded insertion sorting;
fall back to full sorting after arbitrary rearrangement. Candidate pair ordering
and narrow-phase arithmetic remain unchanged.
Validation: the 8,192-body profile attributes 53% of sampled CPU self time to SIMD
leaf interactions and 22% to traversal. The first 72-case tuning sweep passed
force RMS <0.005 and normalized momentum/torque <1e-12. Production 0.25 is now
included in the existing independent force gate. A packed-output SIMD trial
passed exact large-system comparisons but showed no consistent whole-engine gain
and was removed. Smaller leaves also failed to improve all tested distributions;
wider opening tolerances require trajectory qualification before release.
The collision-order candidate passes 256-body randomized swept-contact checks
and fourteen exact 8,192-body comparisons over 128 ticks each. The longer warmed
whole-engine sample improves quiet swarms by 5.7% and disordered swarms by 0.7%
on this noisy host; report this as a modest gain, not a change in scaling order.

### 165 — Qualify a faster tree opening with versioned replay behavior

Review needs: the tree still spends most of its time on direct leaf pairs. A wider
opening wins the tuning sweep but must pass physical accuracy gates and preserve
already saved trajectories. Published build metadata also hard-coded save version 3.
Implemented: new rules 7 use opening 0.35 with eight-body leaves; rules 6 retains
0.25 and older systems retain their original behavior. Timestep and exact stellar
and near-leaf interactions are unchanged. Add alternating whole-tick rules 6/7
benchmarks with conservation checks to both CI architectures. Derive release
metadata from the WASM save-version export. Generation/device tools recognize 7.
Validation: direct-gravity trajectory convergence, energy/momentum, prograde and
retrograde moons, replay reconstruction, and forty-year 1,024-body stability pass.
Fixed reference hashes captured from deployed a633c3d protect rules-6 physical
fields, ledgers and histories at 512/513/1,024/8,192 bodies. Forty-two additional
complete before/after legacy checkpoints pass. The local disordered-swarm sweep
improves complete ticks by 1.46x at 1,024, 1.59x at 4,096, and 1.50x at 8,192;
the last case is 55.99 to 37.42 ms/tick with the same four early collisions.
Approximation error increases within the independent force/orbit gates; this is
explicitly a versioned speed/accuracy tradeoff, not bitwise new/old trajectory parity.


### 166 — Keep orbital integration resident on the GPU for qualification

Review needs: force-only GPU round trips cannot establish the benefit of GPU
integration. Repeated transfers hide the potential gain, and static forces say
nothing about accumulated float32 orbital error.
Implemented: an isolated four-substep KDK GPU prototype retains positions,
velocities and accelerations in storage buffers, with dependent work separated
by dispatch boundaries. Each bounded batch reads one complete state. Compare
moving worlds against a Rust f64 oracle using the same direct/tree force selection.
Measure one year of prograde and retrograde moon drift, energy and momentum, and
require identical results across different batch boundaries. Add the report to
on-device comparison and both software and Apple hardware GPU CI projects.
Validation: the f64 oracle matches collision-free gameplay exactly at 5/64/512
bodies, including arbitrary batching, while leaving the source replay unchanged.
Malformed state, nonfinite values, invalid tick requests and f32 range failures
are rejected. Actual shader execution and orbital accuracy are CI gates; this
prototype does not provide gameplay collisions, migration, escapes, histories or
cross-device replay and cannot be selected for live physics.


### 167 — Report achieved physics speed alongside rendered FPS

Review needs: 60 rendered FPS alone can conceal a large simulation advancing
below the requested warp. Device reports required manual tick-rate conversion,
and the preparation message incorrectly said quarter speed for 1x swarms.
Implemented: show achieved/requested physics speed in the FPS overlay and export
both plus a throughput ratio in device report version 2. Share the scheduler's
102.4 ticks/s base rate, reset the overlay measurement on timeline, speed and
play/pause transitions, and report the actual prepared scenario speed. Paused
physics is identified explicitly; bounded recordings still exclude idle time.
Validation: all 287 headless Node tests and workspace/all-feature Clippy pass.
A 60-FPS fixture with half-rate physics reports 0.5x achieved against 1x requested;
catch-up, slow motion, pause and invalid rates are covered. Browser swarm checks
require the paused label after acknowledgement. Build contracts and payload
budgets pass at 474,114 WASM bytes and about 725 KB total. The Apple M1 rules-6/7
comparison independently confirms disordered 8,192-body ticks improving from
51.48 to 31.10 ms (1.66x), with the existing physical accuracy gates unchanged.

Current next needs: obtain sustained phone/tablet reports that include both frame
rate and achieved warp; compare the resident GPU result with complete CPU ticks
without conflating its missing collision/history work; qualify GPU collision and
replay behavior before activation; and reduce tree moment/build work. The new
8,192-body sampled profile is 45% SIMD leaf pairs, 20% traversal and 14% tree
building, with roughly 8% in sorting helpers. Profile shares include profiler
cost and describe where to investigate, not an independent speedup measurement.

The iteration-166 Apple GPU job passes resident moving-orbit qualification:
1,024/4,096/8,192-body collisionless speedups are 1.54x/2.42x/2.34x. The 8,192
case is 24.46 to 10.46 ms/tick against the f64 orbital oracle. One-year moon
phase errors stay below 0.001 radians and split batching matches exactly. GPU
energy drift (2.44e-6) and momentum drift (3.12e-6) remain greater than production
f64 requirements; both precision and collision handling remain activation gates.


### 168 — Consolidate on one current physics implementation

Review needs: the user explicitly removed historical-save compatibility from
scope. Legacy collision, softening, math, moon-control, mission and tree-opening
branches increased code and test cost without serving the current game.
Implemented: remove World rule selection and all historical physics branches,
old generator command behavior, historical missions and duplicated campaign
fixtures. Every authored recipe, lesson, device workload and scenario uses format
7. The importer accepts only that format; all worlds use the same optimized
physics. Keep 25 current campaign success/failure fixtures, scalar/SIMD parity,
conservation, orbital convergence, swept contacts and replay reconstruction.
Remove the rules-6/7 runtime comparison; tuning still measures algorithmic
candidates without retaining old engines in the game.
Validation: current-format rejection tests preserve the running world on malformed
imports. Swept merger tests now use gas giants, which accrete under current rules;
solid graze/disruption tests continue independently. Campaign and physics gates,
current-build differential checks and payload verification pass. All 170 Node
tests and 286 scalar/SIMD checkpoints pass. Fifty-six whole-system comparisons
at 64/512/1,024/8,192 bodies match the previous current-format build exactly.
The forty-year swarm gate also passes. A resonance-capture recipe now specifies
its physical initial conditions explicitly instead of depending on the removed
generator. WASM falls from 474,114 to approximately 448,000 bytes. Historical
save preservation is intentionally no longer a gate.


### 169 — Qualify long-lived systems and make experiments restorable

Review needs: prioritize long-run orbital reliability, restartable experiments,
detailed observations, controlled comparisons, device evidence and scaling
research that remains stable over time.
Implemented: add required 600-year release qualification with a longer isolated
orbit, fixed-step refinement and independent DOP853 checks of orbital elements,
phase and apsidal drift. Add a persistent collisionless tree/direct gate. Fix
unrestricted inward disk migration with a smooth inner edge and symmetric torque
splitting; use sticky fixed refinement for authored moons and disk migration.
Add validated sandbox restart state, exact-build/checksummed bounded IndexedDB
caching and command fallback. Keep campaign scoring authoritative. Add pinned and
priority histories, a recent window, independent population summaries and sampled
flyby records. Add same-age body overlays, common-scale charts, retained lineage
and up to three one-condition variants. Named saves now flush the active portable
autosave, fixing an immediate-reload race. Add physical-device report aggregation
with exact build/quality/pace gates and explicit pending hardware evidence.
Validation: native and WASM tests cover restart continuation, malformed state,
command-only campaigns, observation purity, history bounds, flyby exclusions,
comparison supersession and device provenance. Browser journeys verify reload,
corrupt-cache fallback, worker failure/recovery, variation saving and comparisons
on desktop, phone and tablet. The full browser suite passed 285 tests, with
53 project-specific skips. Independent numerical checks exposed and corrected
moon-phase and migration failures; raw reports and limits are retained in
review-evidence and required by the deployment job.

### 170 — Measure force accuracy and reject unstable GPU speedups

Review needs: optimize large populations without trading away long-lived orbital
reliability; examine literature, SIMD, error-controlled trees, GPU precision and
explicit changed-physics alternatives.
Implemented: extend tree tuning with RMS/p99/worst force errors and a symmetric
error-estimator candidate; retain the existing production tree and SIMD leaves.
Add a mixed GPU prototype with f64 state and close/stellar forces, and a GPU
lifetime test that stops at the first accuracy failure. Correct GPU mass and
initial-energy quantization accounting. Add a native semi-active interaction
experiment with its own Hamiltonian-energy measurements. Document FMM, P3T,
GPLUM, WHFast, secular-error analysis, TRACE and GENGA with primary sources.
Validation: hardware Metal and software WebGPU execute the force, resident-orbit
and mixed-precision probes. Resident f32 integration is faster for large bodies
but is rejected at year fifteen by the moon-axis limit while energy still passes.
Mixed precision loses to transfer overhead. Error-estimator trees are more accurate
but slower. Semi-active experiments are fast with small sampled model-energy
error at 600 years, but omit debris self-gravity and remain disabled in the game.
Paired whole-swarm comparisons preserve exact body states and balances with
approximately unchanged large-N throughput. Scalar/SIMD parity remains a gate.

### 171 — Independent review: engine bugs, release pipeline and code health

Review needs: a fresh source review found the observation event log corrupting
when one tick emits more events than the 24-entry live buffer (ids were located by
arithmetic index), synchronous whole-run replay imports in the worker, a worker
error path that terminated live sessions and could stop the physics loop, a
per-turn replay serialisation in the checkpoint cache, unchecked checkpoint fields
(zero RNG, overflowing strides, impossible work units), a save version duplicated
by hand in the web layer, moons placeable before their unlock, main-branch CI runs
cancelling each other since iteration 161, a 1,550-line `lib.rs`, dense
unformatted JavaScript with no linter, and documentation quoting superseded
counts and budgets.
Implemented: id-keyed event mirroring with a dense-collision regression test; the
WASM API no longer exposes synchronous import, undo or rewind and the worker
rebuilds every world in bounded slices; the worker pump re-arms in `finally`,
message handlers report instead of throwing, runtime errors keep the session and
the frame loop survives draw failures; checkpoint capture answers from tick and
command count before serialising; checkpoints validate RNG, strides, work units,
hold time and resonances; `web/version.js` holds the one save version, asserted
against the engine by tests and the static gate; a single `moons_available` rule
shared by engine and UI with a gating-matrix test; PR-only CI cancellation, a
debug-profile test run, lint and format gates, a browser JSON report artifact and
Dependabot; `lib.rs` split into commands, integrate, orbit, missions, replay,
balances, error and rng modules with `EventKind` and `SimError` enums, one xorshift
helper, an extracted `merge_pair`, and SIMD length assertions; Prettier plus oxlint
for JavaScript with esbuild minification of `dist/`; `app.js` split into notebook,
sweep, device, frame-loop, GPU, campaign and recipe modules behind one context
object; a live region for rebuild progress, accessible play-button names and
system reduced-motion tracking; a strict same-origin Content-Security-Policy.
Validation: campaign `verify` and the seeded `sweep` outputs are byte-identical
before and after the engine refactor; release and debug-profile Rust tests, Clippy
for native and wasm32, 180 Node tests against the built WASM, and the desktop and
phone Playwright projects pass locally; the WASM boundary, whole-`Command`
property test and an IndexedDB-backed store test are new. An `opt-level = "s"`
WASM build measured 30% smaller (503 KB against 717 KB) but 16% slower on 512-
and 2,048-body swarms, so the release profile keeps `opt-level = 3` and the
740 KB budget stands; the payload documentation now states the real numbers.

### 172 — Play-test fixes and a per-phase scaling profile

Review needs: a scripted play-through found that the first challenge won itself
with the default form values, that a laptop-height window hid the Next challenge
button below the field notes, that phone players never saw the challenge brief
because it lived in an unopened tab, that three challenges offered no
progressive hints, that the tool panel said "Make a world" while launches were
disabled, that the last two challenges handed out 1,000 matter, and that a
missing favicon logged a 404 on every first load. The scaling question needed a
measured answer about where a tick's time goes.
Implemented: First light opens at 130% so the first orbit must be corrected;
the Next challenge button follows the goal state; a tappable brief sits in the
scene header on narrow layouts; hints for From dust to worlds, The giant's
nursery and A system of your own; contextual tool-panel headings; budgets of 800
and 500 for the last two challenges, above every authored solution; consistent
"Place your first world" copy; sandbox notes pointing at the notebook and
Observe; an inline SVG favicon; and `benchmark::phase_profile`, which times
forces, contacts, history, satellites, resonances and status per tick on clones.
Validation: campaign, assessment and CLI tests, 182 Node tests and 90 desktop and
phone browser tests pass. The native profile on the review host puts gravity at
more than 90% of a tick at every size from 1,024 to 8,192 bodies (3.3, 7.5, 16.2
and 33.8 ms per tick; 299, 133, 62 and 30 ticks per second), contacts at 2 to 4%,
and every observation phase below 1%, so further scaling work belongs in the
force evaluation and its parallelism, not in bookkeeping.

### 173 — Partition reuse and deterministic gravity helpers

Review needs: iteration 172 showed gravity at more than 90% of every large tick,
with a tree rebuilt and re-sorted for each of five evaluations and three or more
idle cores on every review device. Any speed-up had to keep exact replay,
byte-identical campaign fixtures and the 600-year qualification gates, and had
to produce the same bits whether a device runs zero or eight helpers.
Implemented: the tree is partitioned once per tick and its moments refreshed for
later substeps; the first kick of a tick reuses the cached forces, so a tick runs
one evaluation per substep; the physics identifier moved to `…-edge025-v2` with
the previous identifier still accepted on load. A resumable tick (`tick_start`,
`force_request`, `force_compute_owned`, `tick_forces`, `tick_local`) lets the
worker share each force evaluation above 1,024 bodies with `force-helper.js`
workers through `ForcePool`, one helper per spare core up to eight. The mutual
tree is cut into sixteen subtrees; each participant runs every pair touching its
own subtrees in the global order and returns only those subtrees as tagged
records, so sums are bit-identical to the engine alone. Helpers without the
tick's partition decline, a failed pool leaves the loop for good, and once an
evaluation falls back the rest of the tick stays local. Messages queue while a
tick is in flight. `phase_profile` counts one evaluation per substep and `npm run
bench:parallel` measures helper pools. A two-substep schedule for large swarms
was implemented, measured and withdrawn: it failed the tree/direct trajectory
gate (0.0012 AU against 0.001 AU at 600 years, carried by a few late close
encounters) while four substeps passed at 0.00027 AU. The mixed-precision GPU
probe's stale import of `orbitState`, which failed the gpu-compute and gpu-metal
browser projects on main, is fixed, and the thousand-body browser test accepts
the swarm's first merger when a fast batch reaches it before the pause.
Validation: Rust release and debug suites, including exact equivalence of helper
reductions for one, three and five helpers, mid-tick fallback and an in-tick
merge; 186 Node tests, among them tick-for-tick equality through the runtime for
one and three helper threads and a helper killed mid-tick; the full browser
matrix including the gpu-compute project; the 600-year tree qualification;
campaign fixtures byte-identical. Native ticks fell from
3.3/7.5/16.2/33.8 ms to 3.09/6.64/13.47/29.71 ms at 1,024–8,192 bodies
(1.07–1.20×); WASM whole ticks from 34.9 to 32.1 ms at 8,192 bodies, and to
25.0 ms with three helpers on the four-core review host (1.38×). `docs/SCALING.md`
records the tables, the rejected two-substep measurements and the remaining
per-participant staging cost.

### 174 — Near/far force split for tree-sized systems

Review needs: one authored moon made an 8,192-body swarm four times slower and
disk migration eight times, because the substep schedule was global while the
bodies needing it were a moon and its host or a body at the inner disk edge.
The fix had to keep exact replay, bit-identical helper reductions, momentum
conservation at the 1e-9 gate and every 600-year qualification, and had to be
qualified on a moon inside a swarm, which no fixture covered.
Implemented: `split.rs` gives every body above the dust boundary a cutoff of
twice its Hill radius (0.6 AU against the star) and cuts each pair force with a
cutoff by a C² step into a near and a far part; dust pairs carry none, so a
swarm without a massive body runs the previous scheme bit for bit. The mutual
tree, or direct summation in exact runs, evaluates the far parts at four coarse
substeps and now opens any cell pair whose bodies could be inside a cutoff; the
SIMD leaf kernel applies the same weights lane by lane. Candidate near pairs are
listed once per tick from the massive bodies with a closing-speed margin and
integrated directly at eight fine
steps per substep, with swept contacts checked among them at every fine step and
a plain overlap check at substep boundaries. Both parts are central forces, so
the composition is symplectic and pairwise symmetric. The orbit probe follows
the same scheme and gains a uniform reference mode; `qualify-split` and
`scripts/qualify-split.mjs` add a giant with two moons inside a 512-body
low-mass disk to the numerics gate, run three ways. The helper request carries
the cutoffs; the physics identifier moved to `…-near2hill8-…-v3` with v2 and v1
saves still loading.
Validation: Rust release and debug suites, with new unit tests that the near
and far weights sum to the full force for every pair, that the candidate list
covers every pair inside its cutoff and margin and never a dust pair, and that
a dust swarm keeps the plain scheme; the helper equivalence, fallback and
in-tick merge tests; 186 Node tests including probe-versus-engine parity at
512 bodies; the browser matrix (285 passed, with the Firefox and WebKit engine
projects unavailable in the review container and a load flake re-run green);
headless verify with byte-identical campaign fixtures. The 600-year
`qualify-split` gate passes with moon phases within 0.013 rad of a uniform
sixteen-substep integration (budget 0.2) and energy within 8.6e-12, and the
tree lifetime gate is unchanged at 0.000272 AU. Back-to-back on the review
host, an 8,192-body swarm with a giant and a moon runs at 40.2 ms per tick
against 157.7 before (3.9×), 2,048 bodies at 9.2 against 35.1 (3.8×), and a
plain swarm at 36.8 against 40.0; three helpers still give 1.46× at 8,192.
`docs/SCALING.md` and `docs/LONG_RUN_QUALIFICATION.md` record the design, the
measurements and the new gate.

### 175 — The first phone recording and the Observe stall

Review needs: the first physical iPhone recording of the 8,192-body swarm
(Safari 27, build 78be598, 2 min 45 s before a speed change ended it) showed
65.6 ticks/s at 0.64× pace, p95 frame spacing 19 ms, average 46.6 fps and a
single 7.3-second stall when the player opened Observe, which any large-swarm
player would hit.
Implemented: the history view now carries `detailed_ids` (the ranked priority
set and pinned worlds) on both the engine and the timeline mirror; the Observe
picker lists those plus the charted world instead of every sampled body of the
swarm, diffs its option list against a cached key instead of re-reading the DOM
every second, and its caption tells the player to select a world in the scene
to chart any other. The device report and its reading are recorded in
`docs/SCALING.md`.
Validation: opening Observe on the 8,192-body swarm in an iPhone-sized browser
took 12.9 s with 28 main-thread stalls near a second each before, and now
draws inside the refresh window with no task over 300 ms, asserted by a new
phone browser test; view parity between the engine and the timeline mirror,
186 Node tests, the Rust suites, the desktop and phone browser suites and
headless verify pass.

### 176 — Size worlds by their Hill radius instead of their neighbours

Review needs: the pairwise sizing pass from iteration 149 shrank a world whenever
a neighbour's silhouette came close, so in systems with many bodies sizes
pulsed as neighbours passed and the scene looked chaotic. The base rule was the
cause: at the default view an Earth was drawn about fifteen Hill radii wide, so
the limiter fought it constantly. System-scale simulators such as Universe
Sandbox, Celestia and NASA Eyes never size a body by its neighbours: they draw
physical sizes with a fixed screen-space icon once a body is unresolved.
Implemented: `appearance.js` now owns the complete display rule. A body's drawn
solid radius is the previous zoom-dependent exaggeration, capped at half its
Hill radius about its primary (the star, or the parent for a moon, at the drawn
interpolated separation), never below its physical contact radius, and never
below a fixed glyph of six CSS pixels (two for dust). The size is therefore a
function of the body, its primary and the view only, smooth in time and
independent of every other body. Two drawn globes can only touch once each sits
deep inside the other's Hill sphere, so a visible contact is always a real
close interaction. `BodyScale` keeps its allocation-stable buffers and id
lookups but no longer sorts or sweeps pairs; giant rings fade as the globe nears
the glyph rather than when a neighbour is close. The placement preview and
pointer picking use the same rule, so a draft world is drawn at the size it will
have once launched. Contact radii, orbits and every simulation rule are
unchanged.
Validation: the body-scale suite now asserts that a world's size is identical
alone and with a neighbour at every separation, view scale and angle; that
resolved globes overlap only inside each other's Hill spheres at both tilts;
that the cap binds for Jupiter at the default view while an Earth and a dust
grain sit on their glyphs; that contact and glyph floors hold for a close moon;
that close views keep the mass-growth law; that positions follow the drawn
interpolation; and that 8,192 bodies size without allocation or reordering
effects. The appearance suite checks the cap, the glyph, and star and unbound
pass-through directly. The close-giants browser test keeps its separated-surface
and selection assertions.

### 177 — Smooth follow views and a button review on the largest swarm

Review needs: the player reported that Follow world zoomed in too far and
showed a wavy trajectory instead of a smooth orbit, and asked for a check that
every button still works and behaves as expected with thousands of bodies.
Three causes were found: the selected orbit guide is a fixed 192-segment
polyline, so at follow magnification each chord is wider than the screen and
the line kinks by several pixels every few ticks; trails end at the newest
physics sample while frames interpolate towards it, so at follow magnification
the trail of the followed world stuck out hundreds of pixels ahead of it and
snapped back each tick; and a lone world's follow zoom was its contact radius
times four, which for anything below a giant is the camera's minimum zoom.
Driving all fifty-odd controls on an 8,192-body swarm found one uncaught error:
selecting a world outside the sampled orbit set read `habitable` from an orbit
that arrives with the next engine update.
Implemented: `orbitPath` accepts a true-anomaly window; when the view is
smaller than the orbit, the renderer samples only the arc within two and a
half view extents of the drawn body, so the guide is smooth at any zoom, and
the cached whole path is used otherwise. Trails draw their final segment to the
body's drawn interpolated position in both inertial and parent-relative modes.
A lone world's follow zoom is now two and a half times its Hill radius about
the star, bounded below by the contact rule and the minimum zoom, so the view
frames the world's gravitational neighbourhood and a moon-sized body at a
sensible size. The inspector reports "Orbit reading pending" until a newly
selected world's orbit arrives instead of throwing. No physics changed.
Validation: a scripted desktop pass over every control on the 8,192-body
swarm (play, speeds, pause, step, rewind, zoom, fit, tilt, wheel, drag, view
dialog, selection, follow, orbit tools, spin, undo, placement, belt seeding,
notebook, checkpoints, export, bug report, recipes, help, tabs, clear, and the
generator) records no main-thread task over 60 ms and no page error after the
inspector fix; the earlier run had the `habitable` error. The swarm browser
test now selects an unsampled world and expects a clean reading that fills in.
The appearance suite covers the windowed arc, its smoothness against the whole
path, the whole-path fallback and an open orbit. Follow screenshots of a giant
and of a lone world show the guide passing through the globe without kinks.
190 Node tests, lint, format, the design audit and the dist check pass; the
desktop and phone browser projects pass.

### 178 — A star that shines, a painted sky and light trails
Review needs: at the opening zoom the star was a four-pixel dot, worlds were
dark specks, guide lines and trails were single aliased pixels, and every
experiment shared one faint background.
Implemented: a sky painted once per seed and size into a texture (warped
nebulae, a dust lane, two star fields) that costs one lookup per frame and
drifts slightly as the camera pans; a few live twinkling stars; a corona sized
in CSS pixels that tightens once the stellar limb resolves, so the bright disk
is still the impact radius; anti-aliased instanced lines whose width follows
their opacity, blended additively; brighter small globes with a tinted haze;
larger giant glyphs; and rings of light for placements, burns, new moons,
escapes, stellar impacts and completed challenges. Impacts flash. Reduced
motion removes the rings, flashes and flares.
Validation: Node, lint, format and `check` pass, and the Chromium suite passes
at all seven viewports. The stellar-limb test now applies its dark-gap rule
only where the star is more than a few pixels wide.

### 179 — The music of the spheres
Review needs: sound effects were dry oscillators, every impact sounded alike
and nothing in the audio reflected the system on screen.
Implemented: a seeded stereo reverb and a limiter on the master bus; a filtered
noise thud under impacts, deeper for heavier bodies; and orbital chimes. A
world rings its own note, pentatonic by distance with a timbre per world type,
each time it completes a turn, so a system plays its own rhythm and resonant
pairs fall into step. Moving the distance slider previews the note, and placing
a world plays it. View has a switch for the chimes.
Validation: chime tests cover the scale, one ring per turn in both directions,
and silence for rewinds, pauses, dust, moons and crowds; audio voice bounds hold.

### 180 — Aim a launch and see its future
Review needs: launches could only start along the circular direction, the
dashed preview ignored every other world, and a new player saw no preview at
all until entering Place mode.
Implemented: `launch_vector` adds an outward velocity component under the same
speed limits, leaving existing commands and replays unchanged. An arrow beside
the draft world can be dragged to set speed, direction and flight angle, and
settles on exactly circular. `World::forecast` runs the draft ahead on a scratch
copy for about one and a quarter orbits; the scene draws that path and the
panel says whether the launch stays calm, hits a named body, falls into the
star, leaves, or costs an existing world. A lone star shows the draft at once.
Undo is disabled when there is nothing to undo.
Validation: Rust tests check that a forecast ends exactly where the launched
world does, changes nothing, and names each fate; hostile command sequences now
include aimed launches. Node tests check the preview against the forecast and
the arrow against its inverse. A browser test drags the arrow in the real UI.

### 181 — A win worth celebrating, and three medals everywhere
Review needs: finishing a challenge showed one line of toast text; on a phone
the Next button sat in another tab. Six of sixteen challenges had no medals, so
there was little reason to replay the early ones.
Implemented: a victory card over the scene with the discovery, each medal and
what a missed one needs, and buttons for the next challenge or another attempt.
Golden waves cross the system behind it. Every challenge now has Economy,
Restraint and a new Swift medal for the year of completion: 48 in all, with
earned medals kept. The engine records the completion tick, so watching on
after a win never changes the result. Meeting one objective of several chimes.
Phones drop the scene title that overlapped the view buttons.
Validation: a Rust test wins all 48 medals with authored replays, adding four
light-mass scenarios; browser tests win every Twin gardens medal through the card.

### 182 — Contracts: missions that do not run out
Review needs: after sixteen challenges the only goals left were medals. The
sandbox offers freedom but asks for nothing. An untouched mission still asked
for confirmation before leaving it.
Implemented: three discoveries open a ladder of generated contracts and a daily
one shared by everyone. A contract number alone decides its star, wanted worlds,
hold time, budget and medals, so saves and replays carry one integer. The plan
places residents in lanes first and derives the wording and budget from that
layout, so a solution always exists. The atlas shows the next rung, the day's
contract and the current streak; profiles record medals per contract. Leaving a
mission without having placed anything no longer asks.
Validation: Rust tests fly the planned layout for the first 200 rungs and 372
daily dates, at full and half mass, winning every medal. Node tests cover
unlocking, streaks and merging; a browser test accepts, fulfils and advances.

### 183 — A field guide to things gravity does
Review needs: the sandbox has the richest physics and no reason to explore it.
Slingshots, Trojan pairs and resonant chains can all happen, and nothing notices
when they do. Leaving a debris-only challenge left Debris selected.
Implemented: 24 entries, each with a small drawing, a hint before it is seen and
a line of real astronomy after. Detection reads ordinary snapshots, so the
engine and saves are untouched. Only time that passes in front of the player
counts, so opening a saved run earns nothing. A first sighting shows a small
card over the scene that opens the guide. Records travel with profile backups.
The world type returns to Rocky once a challenge stops restricting it.
Validation: one Node test per entry builds a reachable system in the real engine
and fills it; others cover loading, rewinding and unknown records. A browser
test drops a world into the star and opens the page.

### 184 — Cinema view and pictures to keep
Review needs: the scene shares the screen with panels, bars and guides, so there
was no way to simply watch a system or keep an image of it.
Implemented: Cinema (or C) gives the whole window to the scene and hides guides,
selection marks and the distance grid. A camera tour alternates between the whole
system and its most interesting worlds, moon families first, drifting slowly in
height and distance. Dragging or scrolling takes over; Camera tour resumes. Save
picture writes a captioned PNG with the seed and year. Escape restores the exact
view and layout. Reduced motion starts with the tour off.
Validation: a Node test samples a 78-second tour at 60 fps and bounds every step
in position, zoom and height. A browser test enters, saves a real picture, takes
over the camera, leaves and places another world.

### 185 — Worlds worth zooming into
Review needs: every gas giant wore the same torn zebra stripes, dry worlds were
one orange, and light stopped at a hard edge. The cinema view made it plain.
Implemented: giants have clean, sheared belts in one of four palettes, cooler
rings to match cooler globes, and some keep only a slim ring. Dry worlds are
rust, ochre, basalt or pale highland with fine grain and craters up close; ice
shows long cracks; clouds stretch into bands. Worlds too near their star glow
through their seams, more strongly around brighter stars. Day fades into night.
Fine detail is only computed once a globe is large enough to show it.
Validation: a Node test covers the heat rule; browser tests cover rendering and
sizing as before. Close-ups of ten seeded worlds were compared before and after.

### 186 — Sound you can actually hear
Review needs: measured in Chromium, music at the default setting averaged -48 dB
and the loudest impact peaked at -27 dB, inaudible on a phone speaker. Every
instrument was a bare sine.
Implemented: the mix is about 16 dB louder with the existing limiter holding the
peaks. Pads are detuned, filtered strings, the bass has some edge, and each bar
opens with a glassy octave. Every kind of star has its own key, shared by music,
cues and orbit chimes, so an amber dwarf sounds lower and warmer.
Validation: the same measurement now reads -32 dB average for music and a -6 dB
peak with an impact, a victory and six chimes at once. Node tests cover the key,
the score's range and voice limits.

### 187 — Worlds have names
Review needs: "World 7 fell into the star" is a log line, not a loss. Nothing in
the scene said which dot was which.
Implemented: a list of 159 names, dealt out by the seed and the world's number,
so replays, links and reloads agree and nothing new is saved. The inspector,
journal, hints, charts and forecasts use them. Debris stays numbered until it
becomes a world. The scene labels the world under the pointer, the selected one,
and each subject of a camera tour, with what it is: garden, giant, moon of whom.
Validation: Node tests cover uniqueness over 1,200 worlds per seed and message
rewriting; browser tests check inspection still follows the right world.

### 188 — A system in a link
Review needs: sharing meant exporting a file, sending it and explaining Import.
Implemented: Share link packs the whole experiment, compressed, into the address
fragment, which browsers never send to a server. Phones open their share sheet;
elsewhere it is copied. Opening one shows the system paused at the same moment
and first keeps the previous run in the notebook. A challenge or contract that is
still locked can be watched this way without earning anything.
Validation: Node tests cover exact round trips and refuse truncated, foreign,
oversized and over-expanding links. A browser test shares, starts over and
returns through the link on a fresh page.

### 189 — The first five minutes on a phone
Review needs: the first launch is wrong on purpose, but on a phone nothing said
so. The planet left the screen, the count of calm worlds stayed at zero, and the
explanation sat in another tab. After Observe, the Sculpt tab opened halfway
down. A steady orbit's chart filled with rounding noise.
Implemented: the goal over the scene carries live advice, such as whose path is
too stretched and what to change. The camera widens on its own to keep bound
worlds in view until the player moves it, and Fit hands control back. Sculpt
opens at its top. Charts keep a minimum scale of 2% of the reading.
Validation: Node tests cover each piece of advice and chart geometry; browser
tests cover panels and navigation on seven screen sizes.

### 190 — Home, and habits
Review needs: eleven starting points and none was the one everybody knows. Sound
had to be found and switched on again every visit. Changing pace needed the
mouse. Help predated aiming, contracts and the field guide.
Implemented: The neighborhood places Mercury to Jupiter with their real sizes of
orbit, masses, eccentricities and directions of perihelion, plus the Moon, under
their own names. The sound choice is remembered and resumes with the first press
or key; the button glows softly until it has been tried once. Brackets step the
pace of time. Help and view settings describe what the game does now.
Validation: a Node test runs the system for 60 years and checks each orbit's size
and shape, that only Earth is a garden and that the Moon stays. A browser test
covers sound across reloads and the pace keys.

Also fixed here: opening Observe on a paused system could leave the chart blank
until time moved, because the first reply was for no world in particular.

### 191 — Comet tails, sparks and results to pass on
Review needs: a comet looked like a small ice planet. Impacts were a dashed ring.
A win had nothing to show anyone.
Implemented: icy bodies on stretched paths grow tails as they near the star, a
straight blue one pointing directly away and a broader pale one that lags behind.
Impacts throw sparks that cool from white to red, more of them when a world
breaks. Both are drawn from the current state only. The victory card gained
Share: one line with the name, medals and year, plus a link to that very run.
Validation: Node tests check who grows a tail, that every strand points outward,
that sparks spread and expire, and the shared line.

### 192 — The chronicle
Review needs: the journal showed the last five log lines, and impact lines never
said who hit whom. After forty years there was no way to see what had happened.
Implemented: Read the chronicle tells the run as dated sentences with names, from
who set out to who was swallowed, thrown out or burned. Fragment impacts in the
hundreds fold into single lines. It ends with the system as it stands: who is
left, which could hold oceans, who keeps moons. The text can be copied. Journal
lines use the same wording.
Validation: Node tests play real systems and check the opening, the losses, the
ending and the length of an accretion story.

### 193 — Throw something at it
Review needs: the most dramatic thing in the game, a collision, needed careful
aiming or luck. Comet tails were rarely seen.
Implemented: in open exploration, a selected world offers Throw something at it:
a comet, a world or a giant. The aim is solved backwards around the star, then the
engine's own forecast confirms that it connects before anything is launched. The
whole flight is shown first and the view closes in just before the hit, unless the
player has moved the camera. Send a comet shower drops eight comets from the outer
dark past the star. A world reduced to a fragment keeps its name.
Validation: Node tests hit each of four planets of the solar system with all three
projectiles, and check that shower comets pass near the star without falling in.
Browser tests play one hit and one shower.

### 194 — Rescues
Review needs: every goal asked the player to build something. Nothing in the game
was ever at stake, and burns, the most physical control, were hardly used. A burn
was also a blind guess: its result showed only after running.
Implemented: forty rescues. A living world is already there and one to four
intruders are already falling toward it. Each start is found by coasting the
intruder backwards from the meeting point. The player has a few burns to push them
off course, or to move the garden aside. The goal line counts down to the next
impact, and the first intruder is selected at the start. Everywhere burns exist,
the selected world now shows its course, and pointing at a burn draws where it
would lead. Rescues use the contract number space, so records, medals, replays,
backups and share links work unchanged.
Validation: engine tests check that all forty are lost by waiting, that every
intruder is a real danger on its own, and that one early burn per intruder wins all
three medals. The outlook matches from both sides of a meeting. Node tests cover
unlocking and wording, and a browser test plays the first rescue.

### 195 — A lighter sky and calmer pauses
Review needs: the sky is repainted whenever the canvas changes size, which on a
phone is every time a panel opens. On a slow machine that was a visible stall, and
the largest-swarm browser check caught it on GitHub's runners. A paused scene of
8,192 bodies also redrew 30 times a second for twinkling stars alone.
Implemented: clouds are painted at a third of the resolution and stretched, and only
the stars are painted at full detail. A still scene now spends at most about a
quarter of the page's time drawing. Motion and camera moves keep the full rate.
Validation: with software rendering a repaint fell from about 200 to 55 ms at
1520 × 1100, with no visible difference in side-by-side captures. A Node test covers
the frame clock, and the swarm check keeps its original limit.

### 196 — Alarms, and an open door
Review needs: a rescue was silent about its most important moments, and nothing told
a player that contracts and rescues had opened.
Implemented: two low bells and rings around the garden warn of each new intruder on
course, and a rising chord answers when the sky is clear. The third discovery's
victory card says that contracts and rescues are open. Help and README describe
burns, rescues, thrown worlds and the chronicle.
Validation: the rescue browser test plays through both cues; the contract browser
test now waits for the autosave before it reloads the page.

### 197 — The camera goes where the action is
Review needs: the cinema tour visited worlds in a fixed order and often looked away
from the one collision of the evening.
Implemented: while the system runs, the tour looks a few seconds ahead for worlds
about to pass close by each other. It leaves the tour, frames both, holds on the
flash, catches up with the survivor, and then picks the tour up again. Each pair gets at most one visit a minute.
Validation: Node tests cover the look-ahead, the framing, the hold and chase after a
merger and the return, beside the existing check that the camera never jumps.

### 198 — Burns for fingers, and a heartbeat
Review needs: burn previews needed a pointer that hovers, so phones flew blind. The
music did not notice that a world was about to be lost.
Implemented: with a finger, the first tap on a burn draws where it would lead and the
second tap burns. Choosing another burn or world puts the first away. While an
intruder is on course and time runs, a heartbeat joins the score.
Validation: a browser test taps through a preview, a change of mind and a burn on a
phone. Node tests keep the tense score inside the music's limits.

### 199 — A second sun
Review needs: every system had one light. Giants could be piled together without end and
stayed giants. Real skies are full of pairs.
Implemented: the sandbox can place companion stars, brown dwarfs and red dwarfs of up to
0.3 solar masses. The pair turns about a centre that stands still. Worlds may keep to
either sun or circle both, and an orbit that encloses the pair is measured, drawn and
launched about their common centre. Giants whose gas adds up to 4,000 Earths ignite.
Companions light the worlds that face them. Two starting points and four field guide
entries lead there. Challenges and contracts are unchanged.
Validation: Rust tests hold the centre of mass still for twenty years, keep a garden
beside a distant companion for forty, keep a world around both suns for forty, balance
energy, momentum and angular momentum for a 480-fragment disk beside a companion, and
replay it bit for bit. Both starting points stay whole for sixty years.

### 200 — Graphics that keep up
Review needs: on slow machines a paused swarm of 8,192 bodies still held the page for
over a second per frame. The physics also sent states faster than the page could take
them in, so taps waited behind a queue of stale ones.
Implemented: the physics sends its next state only once the page has taken in the last.
Drawing measures how long each frame really holds the page, graphics included. It lowers
its resolution, to half at most, and to seven tenths on
plain displays, until frames flow, and restores it when there is room.
Still scenes rest according to the same measure.
Validation: Node tests cover the pacing, a lost reply, the settling of the resolution and
its return. On one core the canvas settles at half width and long tasks shrink.

### 201 — Pictures in the lists
Review needs: the atlas and the starting points were walls of text. The field guide
already showed how a small drawing tells one system from another.
Implemented: every challenge, contract and starting point has its own small drawing. A
starting point's is made from the worlds it places and a contract's from what it asks
for, so neither can fall out of step.
Validation: Node tests check that each picture exists, fits its frame and shows what
was placed or asked. Screenshots reviewed on desktop and phone.

### 202 — Ignition
Review needs: when piled giants became a star, nothing marked the moment.
Implemented: the merger that lights a brown dwarf sends out three red rings, plays a
chord that climbs from the lowest note, and has its own line in the chronicle. The
chronicle also names companion suns and counts what circles them as planets.
Validation: Node tests cover the line and the field guide's own ignition check, which now
shares one definition with the sound and the rings.

### 203 — A clip to keep
Review needs: the cinema view could save one picture, but the game is about motion.
Implemented: Record clip saves twelve seconds of the scene, with its sound when that is
on, as a video file. It starts time if the system is paused, counts down on its own
button, stops on request or on leaving, and holds the drawing size steady meanwhile. It
is hidden where a browser cannot record. A note about a first sighting no longer covers
the view controls on narrow desktop windows.
Validation: a browser test records and saves a clip on desktop and phone. A saved clip was
checked for 354 frames in twelve seconds and an audible track.

### 204 — Wider contracts
Review needs: the ladder is endless, but after a dozen rungs it repeated the same six
requests around one sun.
Implemented: from contract 12, and in dailies from 2027, a red dwarf may already be there,
far out or hugging the star. Two new requests ask for a world on the giant's own orbit
and for a world of the second sun. Earlier numbers keep the contract they always were.
Which way a world turns is now judged about whatever it circles, so a slow outer world
around two suns is not misread as the star swings by.
Validation: Rust tests win the first two hundred contracts and two years of dailies with
every medal, and check that earlier contracts are unchanged.

### 205 — Living worlds
Review needs: keeping a garden calm ended with a tick on a list. Nothing about the world
itself rewarded patience, and a rescue protected a world that looked like any other.
Implemented: the engine now watches the climate of each rocky or icy world. Calm years
fill seas, spread forests, light cities on the night side and finally send up ships.
Leaving the band undoes them four times faster, a comet sets them back, and a heavy
impact ends them. Each step has a sound, a ring, a journal line, a reading in the
inspector and its own words in the chronicle, and three discoveries join the field
guide. Rescued worlds start with cities. Life never affects motion or a challenge.
Validation: Rust tests cover every stage, a failed climate, a comet, a planet-sized
strike and checkpoints; the field guide test reaches all three discoveries.

### 206 — Close company
Review needs: a companion star was a blurred dot when visited, zooming the wheel while
following a world let go of it so it slid out of view, and contracts that ask for a world
60° from a giant left the player to work out the angle.
Implemented: brown dwarfs show dark cloud belts and red dwarfs a simmering surface, and
both fill the view when followed. Wheel and pinch keep a followed world in the middle;
only a drag lets go. The launch panel and the inspector now say where a world stands on
a shared orbit, such as "60° ahead of Rowan".
Validation: input and reading tests cover both directions of travel and a followed zoom.

### 207 — Personal records
Review needs: open exploration had discoveries but nothing to beat.
Implemented: the field guide has a second page with eight records, from the longest peace
and the most living worlds to the fastest impact. They are kept only while time passes in
view, travel with profile exports, and announce themselves when an older best falls.
Validation: tests cover whole-year streaks, accidents, rewinds, loaded runs and imports.

### 208 — Captions
Review needs: the journal that tells what happened sits far down a side panel, so a
first forest or a lost world passed unseen by anyone watching the sky.
Implemented: the latest event worth telling appears for seven seconds as a caption under
the scene, in the chronicle's words, and in cinema view too. Weightier events interrupt
lighter ones; fragments and the player's own edits are never news.
Validation: tests cover interruption and expiry; captions were checked at five sizes.

### 209 — Something to try
Review needs: the sandbox opened on "no goal is required" twice over and a paragraph of
advice. Someone without an idea of their own had nowhere to begin.
Implemented: a card with one drawn suggestion at a time: a sight the player has not seen,
then a record not yet set, then a record to beat. It moves on by itself when the idea
comes true, and Another idea skips ahead. The empty goal box is gone from the sandbox.
Validation: tests cover new, experienced and finished profiles; checked on desktop and phone.

### 210 — The long watch
Review needs: rescues end after a few years and there are forty of them. Nothing asked how
long a player could last.
Implemented: a contract with no practical end. The engine itself sends intruders, one every
two and a half years at first and two a year by the fortieth, each aimed at where the
living world will be. Burns no longer restart the clock and one more is earned every two
years. The run stops at the impact with the years it stood, which is also a personal
record. Forecasts show only what is already in the sky. A new watch begins each Monday.
In rescues and watches alike, the camera opens close to the action and a new danger is
selected for the player unless they are already turning another one aside.
Validation: Rust tests check that every one of 200 watches opens with a real danger, that
idle worlds fall within four years, that a careful player outlasts twelve, and that a
watch replays exactly. A browser test plays one to its end and begins again.

### 211 — A quiet machine for the stopwatch
Review needs: the test that opens Observe on 8,192 bodies allows no pause over 300 ms. On
a busy CI machine it shared four processors with other browsers and timed them instead.
Implemented: tests tagged `@alone` belong to a project that starts after every other one
has finished. The budget is unchanged.
Validation: a configuration test checks that it runs exactly once and waits for the rest.

### 212 — The world at stake
Review needs: while the player follows an intruder, nothing on screen marks the world it
is falling toward, and in a crowded watch that world is easy to lose.
Implemented: four slow arcs circle the defended world, green while the sky is clear, red
and pulsing while an impact is on its way. They hold still with reduced motion and stay
out of cinema view.
Validation: checked by playing the first years of a watch.

### 213 — The score hears the system
Review needs: the music repeated every hundred seconds and sounded the same over an empty
star as over a world full of cities, though life is now the point of a long game.
Implemented: the theme has an answer, eight new bars that start low and climb home, so the
score takes twice as long to repeat. Life adds small voices as it advances: birds with the
forests, a quick lit-window pattern with the cities, one long climbing call with the ships.
Validation: a test counts that each stage adds notes and that the busiest moment stays
inside the 22 music voices.

### 214 — A star's last days
Review needs: the star is the one thing in the sandbox that never changes, and nothing the
player can do to it is worth watching.
Implemented: "Let this star grow old". Over twenty years it swells into a red giant that
swallows near worlds and pushes the green band four times farther out, so ice worlds thaw.
Over six more it sheds 46% of its mass, which widens every orbit, and glows as a planetary
nebula. A white dwarf is left with a small warm band close in, where life can begin again.
The change is a recorded command, so undo, replays, forecasts, branches and the timeline
all work. Four new field guide entries mark the sights.
Validation: tests cover what is swallowed, the 1/M widening of slow orbits, the mass,
momentum and angular momentum ledgers, exact reload mid-shedding in both integrators, and
life beside the dwarf. Limits: the time scale is compressed a hundred-million-fold, and
drag inside the envelope, tides and the wind's own push are left out.

### 215 — Moons that can live
Review needs: a moon's climate was read from its own path around the star. Its motion around
the planet makes that path look wildly stretched, so no moon of a giant could ever be alive.
Implemented: a moon now shares the climate of the world it circles. A new starting point,
"The last days of the Sun", puts an ice moon beside Jupiter that thaws as Mercury is lost.
Validation: engine tests grow seas on a moon and check both promises of the new starting
point; the field guide has an entry for it.

### 216 — Exodus
Review needs: the dying star is a spectacle, but only a spectacle. Burns so far push
intruders away; none of the missions asks the player to fly a world somewhere.
Implemented: twelve missions in which a living world must follow the green band outward for
twenty years while its star swells, past other worlds in the later ones. The goal line says
how long the world stays warm, or how long life lasts without that. When time is up the
ships leave, and the card waits for them.
Validation: engine tests lose all twelve by waiting, win each with at least two different
timings, earn every medal, and reload one mid-flight. The first was also won in the browser
by following the goal line alone.

### 217 — Announce every module
Review needs: the page loads about seventy small modules, and a browser learned of each one
only after reading the one that imports it, a round trip for every level.
Implemented: the build walks the static imports and lists them as module preloads ahead of
the stylesheet. Files stay separate, so tests and caching work as before.
Validation: tests follow imports, re-exports and lazy imports, and compare the links with
the real graph.

### 218 — Stand on a world
Review needs: every world is only ever seen from far above. A red giant, a close moon or a
city at night deserve to be seen by someone who lives there.
Implemented: "Stand on this world" shows its sky from the ground. The star, moons and
planets hang where the engine has them, at the angular size of their contact radius, with
phases and eclipses. The ground follows the world: craters, ice, lava, seas, forests, a
lit skyline, rising ships, or the cloud tops of a giant. Drag or use the arrow keys to look
around; pictures and clips work there too. The code loads on first use.
Validation: unit tests for direction, size, eclipses, terrain and names; a browser test for
entering, looking and leaving. Limits: sizes are as enlarged as everywhere in the game, and
the length of the day is invented.

### 219 — Wind, surf and room on a phone
Review needs: the ground was silent, and on a phone the row of cinema buttons ran off both
edges of the screen, so Exit could not be reached.
Implemented: with sound on, a world with air has wind and one with seas has surf, swelling
slowly and fading out on the way back to orbit. The cinema buttons wrap onto a second row on
narrow screens, and a tall screen looks higher into the sky.
Validation: an audio test for one set of nodes per visit and none left after it; output
measured below the music in a browser; a browser test that every cinema button fits in 360
pixels. The build check now expects the preload links of iteration 217.

### 220 — Sights from the ground
Review needs: standing on a world was a view with nothing to look for, and nothing told a
player it was there. After a world was destroyed, the message covered the cinema buttons.
Implemented: five field guide entries that are seen only from the ground: a giant overhead,
an eclipse at noon, two suns at once, a red giant, and the sky of a world as it is lost.
The sandbox ideas suggest them like any other. Messages stay above the cinema buttons.
Validation: each entry is reached through the engine and the ground's own sky in tests; a
browser test sees the first and the last and measures the message. The guide has 41 entries.

### 221 — Call down a comet
Review needs: a comet had no tail in the sky of a world, and a strike on the very ground the
player stood on passed without a sign.
Implemented: comets show a coma and a tail blown away from the star. A strike on this world
is a flash, a shake, a dome of fire on the horizon, falling rock and dust that reddens the
sky for a while, all scaled by mass and speed. In the sandbox "Call down a comet" aims one
at the ground underfoot; the day turns to bring it up, and the view follows until the player
looks elsewhere. Reduced motion keeps the fire but not the flash or the shaking.
Validation: unit tests for force and tails; the browser test calls one down. The fire is
placed in view on purpose: the engine does not know which side of a world was hit.

### 222 — Eight thousand fragments, drawn cheaply
Review needs: the online check for the largest swarm failed again. Measured on the hosted
machines, one frame of 8,192 bodies took 0.8 to 1.6 seconds, because their software
graphics runs every branch of the planet shader for every speck. Frames then piled up in
the queue, and opening a panel had to wait for all of them.
Implemented: loose fragments have a short shader of their own and are drawn together as single
points, behind the worlds. A new frame starts only when the graphics processor has finished the
last two, or the last one on a slow device, and resolution now follows how long a frame
really took.
Validation: the same scene took 0.13 to 0.16 seconds on the hosted machines afterwards. A
test drives the queue with a pretend graphics processor; still and moving scenes keep their
30 and 60 frames a second in a browser.

### 223 — Rings from fallen moons
Review needs: a moon that fell onto its planet simply vanished. Giants wore rings with no
story behind them, and rocky worlds could never have any.
Implemented: a moon that merges with its own host leaves a ring for 120 years. The engine
remembers what fell, when, and how much of it was ice; the matter itself joins the planet,
so motion and old replays are unchanged. From space the ring circles the globe. From the
ground it is a bright arch along the equator, with the planet's shadow across it at night.
A heavy strike scatters it. Two new sightings and a sound go with it; the guide has 43.
Validation: engine tests for giants and rocky hosts, fading, strikes and checkpoints, and
that a ring pulls on nothing; tests for its brightness; pictures at morning, dusk and night.
Limits: the ring's size is that of the drawing, not of a Roche limit.

### 224 — A way down from the scene
Review needs: the view from the ground was reached through a button deep in the inspector,
which sat alone on a row of its own, or through Cinema.
Implemented: choosing a world shows "Stand on Cinder" in the corner of the scene, where the
general hint was. The four inspector buttons form an even grid.
Validation: pictures at desktop and phone size; the browser test takes the new way down.

### 225 — A passing star
Review needs: the sandbox could throw comets and planets at a world, but nothing that
reached the whole system at once.
Implemented: "Send a passing star" lets a red dwarf in from the emptiest side, too fast to
be caught, on a path that comes within 1.5 to 2.8 AU of the star. It uses the ordinary
launch command, so replays and shared links hold it. A field guide entry goes with it; the
guide has 44.
Validation: in the neighborhood recipe it passes within a quarter AU of the distance chosen
and leaves inside four years for three draws; a browser test sends one and counts it out.

### 226 — Grand tours
Review needs: every mission asks the player to build a system or guard one. Nothing uses
the most famous thing gravity does for people, which is to carry a probe from world to
world, and nothing makes the moment of a launch matter.
Implemented: sixteen tours. A probe leaves from World 1, wherever that is by now, and must
pass within 0.12 AU of every other world. The forecast follows the whole flight, marks
where each world will be when the probe comes nearest, and says what it passes and what it
misses, so running the system shows launch windows opening and closing. The probe is drawn
as a small spacecraft with its wings toward the star. Burns correct the
flight, and a gentle 2% burn joins the 10% ones everywhere. In three tours the launcher is
too weak and a giant has to lend speed. Each world passed sends a postcard: a small picture
of the morning there, drawn by the same shader as the view from the ground, with its own
sky at that moment. The winning card shows them all, and saves
any of them as a picture.
Validation: engine tests fly every tour with a recorded flight that earns every medal,
check that idle worlds stay calm and that nothing is seen without a probe, and reload one
mid-flight. Node tests cover the wording and the launch site. A browser test waits for a
window, launches, wins and looks at the picture, on desktop and phone.

### 227 — Play it again
Review needs: only the next contract, rescue, exodus or tour could be opened. Once won, a
mission with medals missing was out of reach after leaving its winning card.
Implemented: under each of those cards, a list of the ones already won, newest first, with
the medals held. Choosing one starts it.
Validation: a node test covers the order and the series; both sizes were checked by eye and
an earlier tour started from the list.

### 228 — Bring life
Review needs: "The neighborhood" opened on an Earth of bare brown rock, because life always
began from nothing. A player who wanted to see what happens to a living world had to wait
for one.
Implemented: "Bring life here" appears in the sandbox for any rocky or icy world whose whole
orbit is in the green band, and gives it forests. It is a recorded command, so undo, replays
and shared links hold it. The neighborhood's Earth now starts with seas and city lights.
Validation: engine tests refuse cold worlds, stars, inhabited worlds and challenges, and
replay the rest exactly; a browser test brings forests to a new world and undoes it.

### 229 — Drag back through time
Review needs: one late burn in a rescue meant starting over. Looking back was possible, but
only from a folded section inside the notebook. A finished mission that was rewound and won
again better did not count, so the medal was never given.
Implemented: a line beside Run shows the time already lived through. Dragging it back
rebuilds that moment, and small systems follow the thumb. Running or burning from there
takes another road. In the sandbox the original is still kept in the notebook, now at most
three of them, and a full notebook no longer stands in the way. A win counts again once time
has gone back before it. A tour keeps its camera and its postcards through all of this.
Validation: node tests cover the queue of wishes and the notebook limits; a browser test
loses a rescue, drags back, burns and wins it, then goes back and wins again.

### 230 — Go back to the moment it happened
Review needs: the slider showed how much time had passed but not where anything happened, and
the chronicle told of a strike without a way to see it. One leftover piece was "1 fragments".
Implemented: strikes, losses, escapes, new life and discoveries leave a small colored mark on
the time slider. Lines in the chronicle can be pressed: the system goes back to just before
that moment and the camera looks at the place. Debris striking debris leaves no mark.
Validation: node tests check that marks stay after a state no longer lists them and disappear
when another road is taken; the rescue test goes back through the chronicle.

### 231 — Night skies
Review needs: night on a living world was only stars, and the rings a giant wears in the
main view were missing when it was seen from the ground of another world.
Implemented: curtains of green and violet light hang over worlds with thick air, brighter
near the star and different for every world. Grains of dust burn up overhead now and then.
Neighbors wear their rings, seen from the ground, also when they cover the sun. The field
guide has a new entry for the lights. Reduced motion keeps the curtains still.
Validation: looked at nights, days, an eclipse and a moon of a ringed giant; node tests reach
the new entry and check that the lights depend on the world and its distance.

### 232 — Where a star was
Review needs: a sandbox star could only grow old. The most famous thing gravity makes was
missing, along with the surprising fact about it: from afar it pulls no harder than its star.
Implemented: a star of any age can collapse into a black hole of the same mass. Not one orbit
changes, but the green band is gone, life fades and worlds freeze over. The scene follows
light along its bent path around the hole, so the sky curves and the far side of the glowing
disk shows above it. It flares when it swallows something. It can be seen from the ground of
any world. A star going out has its own sound and lowers the music, and a new starting point
sends four strays into the dark. Two new field guide entries. The command is recorded, so undo, saves and links hold.
Validation: an engine test compares every position with a run whose star still shines, and
checkpoints and replays match exactly; node tests reach both sightings; a browser test
collapses a star and undoes it.

### 233 — Watch it again
Review needs: at a normal pace two worlds meet in the blink of an eye, and in a wide view the
strike itself is a few pixels. Going back for it took the slider, the pace and the camera.
Implemented: after a strike between worlds or a fall into the star, a button under the scene
offers to watch it again. The system goes back a few weeks, moves in close and runs at the
slowest pace, then returns to the old pace and view by itself. An edit withdraws the offer,
and very large systems do not make it.
Validation: node tests for what can be offered; a browser test watches a collision twice and
finds the pace restored and no extra notebook entry.

### 234 — Breakaway
Review needs: a black hole was only something to look at. The one trick that spaceflight
depends on, burning at the lowest and fastest point, was never the heart of a puzzle.
Implemented: twelve breakaways, where a probe circles a black hole and has only a few burns
to get away for good. Later ones need a burn in stages, or a giant that adds what the burns
cannot. The goal line says whether the probe is falling or climbing and how far the lowest
point is, one button runs to exactly that moment, and the path a burn leads to turns green
when it is free. Medals reward unspent burns and quick escapes.
Validation: an engine test wins all twelve with every medal, shows that the probe never gets
away by itself and that the same burn far out is wasted; node tests follow the goal line down,
up and out; a browser test waits, boosts and wins on desktop and phone.

### 235 — The road not taken
Review needs: going back and doing something else is what the slider is for, but what would
have happened otherwise was gone, so the effect of a change could only be remembered.
Implemented: after going back, faint rings with short dashed tails show where every world was
at this moment the last time, only where that differs from now. A world that was saved, or
lost, stands out at once. A line explains the rings the first time, and view settings can
turn them off. Another system starts without them, and long histories stay bounded.
Validation: node tests compare rings with a known orbit and check that an unchanged path
draws none; a browser test sees rings after a second attempt; looked at on desktop and phone.

### 236 — A lighthouse in the wreck
Review needs: a star could fade or go dark, but never with a bang. An explosion also teaches
the opposite of a black hole: take away most of the pull at once and nothing round survives.
Implemented: a sandbox star can explode. It keeps 0.35 of its mass, so every world on a round
orbit flies off and only one lingering far out on a long orbit may stay. Threads of hot gas
race outward and thin out over thirty years, and a pulsar sweeps two beams around like a
lighthouse, also over the ground of a world that is still there. Life ends at once. It has its
own sound, two field guide entries and a starting point. What is left can still collapse.
Validation: engine tests check that mass, momentum, angular momentum and the energy ledger
balance, who stays, and exact checkpoints and replays; node tests reach both sightings; a
browser test explodes a star and undoes it; looked at from outside and from the ground.

### 237 — From mark to mark
Review needs: the marks on the line of time could only be reached by dragging, which is hard
to do exactly and not possible from the keyboard.
Implemented: the comma and the period jump back and forth between the marks, a little before
each, and to both ends of the line. The help text names them.
Validation: node tests walk the line both ways; a browser test jumps back to before a
collision.

### 238 — An atlas that opens fully
Review needs: with contracts open, their cards filled the atlas, and the list of discoveries
below them was squeezed to a line one pixel high. Nobody could go on with the campaign or
play a mission again for its medals.
Implemented: the atlas is one page that scrolls as a whole. Its close button and two buttons
for contracts and discoveries stay in view, and it opens at the next discovery until all of
them are made.
Validation: a browser test with every contract open reaches and starts the second mission
on desktop and phone.

### 239 — Two moons, two presses
Review needs: playing all sixteen challenges again showed that the moon challenges hid their
only tool below the star, the seed and the statistics, showed nothing of the path a moon
would take, and put a second moon exactly on top of the first. Challenges that begin with a
giant showed no preview of the first launch.
Implemented: where only moons can be made, the form for them comes first. A dotted ring shows
the path, start and direction of the next moon, and turns red with a warning where another
moon already travels. The next moon is offered the widest gap left. Challenges and contracts
that begin with other worlds show the first launch and its forecast like all the others do.
Validation: node tests for the choice of a gap; a browser test wins the first moon challenge
with two presses; looked at every challenge on desktop and phone.

### 240 — One place, one world
Review needs: pressing Place world twice put two worlds in exactly the same place. They looked
like one, counted as two, and merged as soon as time moved.
Implemented: a launch into a spot that is taken shows the new world and says who is there. It
can be moved first, or a second press lets them merge on purpose. Contracts no longer show an
empty choice of star and a seed that cannot be changed.
Validation: a node test for the taken spot; a browser test presses twice, is warned, moves
the world and places it.

### 241 — Small things on a small screen
Review needs: in the picture of our own neighborhood, rain filled the first seas of the Moon.
On a phone some buttons stood beside labels they do not belong to or had uneven widths, one
list cut its own words off, and check marks came in two colors.
Implemented: life needs a world at least half as heavy as Mars, and the inspector says why
nothing grows on a lighter one. Buttons in the sandbox share one width, labels have their own
line, the list fits its words and every check mark is amber.
Validation: an engine test keeps our Moon bare beside a living Earth; node tests for the
inspector's line and the name in a sentence; looked at every panel and dialog on a phone.

### 242 — Space always runs time
Review needs: after clicking any button the shortcuts went dead, and Space pressed that button
again. Right after making a new universe in the sandbox, Space asked to throw it away.
Implemented: a control keeps the keys only when it was reached with the keyboard; after a click
or a drag every shortcut works. Section headings now open with Space from the keyboard. The star
weighs "1 solar mass", not "1 solar masses".
Validation: a browser test presses Space after a click and after reaching a button by Tab.

### 243 — The pulsar keeps time
Review needs: a pulsar is the steadiest clock in the sky, but it could only be seen.
Implemented: while a pulsar is at the center, the music carries a small dry tick, five to a
second, with every sixteenth one a little brighter.
Validation: a node test checks that the ticks are even across beats and that nothing else in
the music changes. Loudness was set from the levels of the other voices, not by ear.

### 244 — No two skies alike
Review needs: the look of a world hung on its number alone, so the second world of every system
was the same orange globe, and most rocky worlds were orange. Venus and Mars looked alike.
Implemented: the seed and the number decide a face, as they decide a name. There are seven
kinds of ground, from rust to dark iron to one under yellow cloud that never clears, wide
continents or broken highlands, smaller and larger ice caps, and four colors of ice.
Neighbors never share a kind. Mercury, Venus, Earth, Mars, Jupiter and the Moon look like
themselves. The view from the ground follows. A moon too light for air no longer shows seas.
Validation: node tests for the faces and for the edges shared with the shader; looked at a
sheet of twelve worlds and at our own system up close.

### 245 — Earthrise
Review needs: from the Moon, the living Earth was a plain tan ball, half out of view. Every
rocky world in the sky had one color.
Implemented: a world with seas hangs in the sky with water, cloud and polar ice, greens as life
spreads and shows its cities on the night side. Other worlds wear the color they have from
orbit. Whoever arrives faces the biggest world overhead, and its name stays above the hills.
Validation: node tests for the first look and for what each world is painted as; looked at the
views from the Moon, Mercury, Venus, Earth and Mars.

### 246 — Better sentences for a crash
Review needs: every merger read "swallows and grows to", even when two equals met or when a
giant of 1004 Earths "grew to 1005".
Implemented: two worlds of similar mass crash into one, a giant hardly notices a small world,
and only a real gain is counted.
Validation: node tests for all three sentences; read the chronicles of two generated systems.

### 247 — More below
Review needs: a long chronicle or dialog could end exactly between two lines, with nothing to
show that more followed.
Implemented: a soft glow marks the edge of a dialog or chronicle that has more to scroll to, and
goes away at the end.
Validation: looked at the chronicle on desktop and at the view settings and help on a phone.

### 248 — The whole path in view
Review needs: the view was fitted to where worlds stood, so an outer giant above the star left
the picture at the sides a year later. On a phone held sideways the buttons covered the
experiment's number.
Implemented: Fit makes room for the whole path of every world on a fairly round orbit; comets
still count only where they are. The number is hidden on low screens.
Validation: a node test for a giant and a comet at the same place; looked at a sideways phone,
a tablet and a large desktop.

### 249 — A name of your own
Review needs: every world has a name, but none that the player chose, and a world that has been
watched over for eighty years deserves one.
Implemented: "Name this world" under the inspector takes up to twenty letters, digits, spaces,
hyphens or apostrophes in any script. The name is an entry in the record like any edit, so
saves, share links, notebooks and Undo keep it, and the journal, the chronicle, the captions
and the sky from the ground use it. It never touches motion, goals or medals.
Validation: engine tests that motion and hold time are unchanged, that names survive replays
and that markup is refused; node tests for the wording; a browser test through a reload.

### 250 — Shadows of moons
Review needs: a moon could cross in front of the star and nothing showed on its planet, though
from the ground the same eclipse turns noon into night.
Implemented: a crossing moon drops a dark spot that slides over its planet, and a moon that
passes behind its planet turns the dim red of every sunset around the edge. Both follow the
worlds as they are drawn, so the spot always lies where the eye expects it.
Validation: a node test for what stands between, beside and behind; looked at a giant and a
rocky world with a moon in front, behind and just beside the line.

### 251 — Home, from outside
Review needs: the view of a living world from its moon is one of the best in the game and
nothing pointed to it.
Implemented: a fiftieth entry in the field guide, seen by standing on a moon under a planet
with seas.
Validation: the field guide test plays a system in which it is seen.

### 252 — Sixteen skies
Review needs: every challenge starts from seed 42, so all sixteen hung before the same nebula
with the same giant.
Implemented: a challenge or contract adds its number to the seed for everything that only the
eye sees. The physics, the names and the sandbox are unchanged.
Validation: a node test that all sixteen differ; looked at every challenge.

### 253 — On the plane
Review needs: the whole game runs in the browser and needs no server, yet it would not open
without a network, and a phone could not keep it as an app.
Implemented: a web app manifest with icons, and a small service worker that keeps one complete
build. The network always comes first, so a new release shows at once; the copy is only used
when nothing answers, and it is replaced as a whole, never file by file.
Validation: a browser test opens the game once, cuts the network, opens it again, places a
world and steps time. Installing on a real phone was not tried.

### 254 — Contracts with names of their own
Review needs: every contract, rescue, exodus and tour starts from seed 42, so each one was about
the same Cinder and Nacre, under music in the same key.
Implemented: a contract's number decides its names as well as its sky, and every challenge and
seed plays its music a little higher or lower. The campaign keeps the names its texts know. A
probe is no longer described as an ice world.
Validation: node tests for names and keys; browser tests of contracts, rescues, tours and
breakaways; looked at every contract type.

### 255 — What a world looks like, in words
Review needs: worlds now have seven kinds of ground and four colors of ice, but the panel for each
one said only "rocky world", so the variety was easy to miss and invisible to a screen reader.
Implemented: the body panel says what the world looks like, from the same numbers that draw it. A
scorched world, one under a coat of ice, a world in the green band and one without a star are
told apart.
Validation: a node test; compared the words with the pictures of twelve worlds.

### 256 — Fire and water
Review needs: moons were the plainest things in the game: small, quiet, always rock, and too small
to look at even with the closest zoom. From the ground, black specks ran along the horizon in
front of a ringed neighbor.
Implemented: a moon on a stretched path close to a gas giant is squeezed and erupts, like Io and
Enceladus. Rock throws up glowing umbrellas and turns yellow; ice sprays fountains from its south
pole. Both can be seen from space, from the ground and in the body panel, and make a new field
guide entry. A moon can be made of rock or ice, chosen under its speed and phase, and the view zooms in four times closer. Ring
edges no longer use derivatives, which are undefined beside a horizon.
Validation: node tests for the squeeze and the entry; looked at both moons from above and below.

### 257 — A star up close
Review needs: zooming in on the star ended in a blank, bright screen with unreadable buttons, and
on the way there its surface was a grid of square blocks.
Implemented: up close a star simmers with bright grains and darker lanes, carries a few spots on
either side of its equator and wears a fringe of flame. The view stops when a globe in the middle
of it fills most of the height, whatever its size, so a small moon can still be seen from close
by. Beaches are finer up close, a planet without moons says so in words, and "Stand on The Moon"
is written as anyone would say it. Standing on an erupting moon has a sound: a rumble through
rock, or the hiss of water.
Validation: node tests for the closest view; looked at every kind of star and all of home.

### 258 — Io and Enceladus, ready made
Review needs: an erupting moon takes a giant, a moon and the right speed, hidden in a closed
section. Few players would come upon one.
Implemented: a starting point that opens beside a volcanic moon as it swings around its giant,
with an icy one farther out. Clockwork moons says that its inner moon erupts, which it now does.
Validation: a Rust test holds both moons on their stretched paths for forty years; played from
orbit and from the ground.

### 259 — Rocks, not clouds
Review needs: with the closer zoom a fragment of a belt was a soft white oval. Seas carried
square patches of cloud, a red dwarf's planets were counted as moons, and a starting point took
whatever number the last experiment had left behind, so its worlds changed names between visits.
Implemented: a fragment near enough to show a shape is a tumbling, cratered rock, each with its
own outline. Swarms still draw their far fragments as plain points. The clouds are clouds, the
planets are planets, and a starting point is the same every time.
Validation: node tests; looked at a disk, a red dwarf and seas up close.

### 260 — The way back is lit
Review needs: a first world launched on a stretched path could circle for ten years while small
print on the other side of the screen said to undo it. Before running, the same launch only said
to adjust the conditions.
Implemented: the reason a path does not count is given as soon as the world is placed, and the
Undo button lights up whenever the advice is to use it.
Validation: node tests; a browser test launches, reads, undoes and launches well.

### 261 — Under yellow cloud
Review needs: from the ground of a world wrapped in cloud the sun was a sharp disk and the names
of planets hung in an empty sky. Names could land on top of one another, sit on the hills in
front of their world, or belong to a moon hidden behind its giant.
Implemented: such a sky shows only a bright patch where the sun is, and no stars at night. A name
that would touch a larger world's is left out, as is the name of anything out of sight.
Validation: a node test; looked at six kinds of ground.

### 262 — A download that never ends
Review needs: on the build machine the browser download for the tests, half a minute's work,
stood still for twenty minutes and used up the time for the whole job.
Implemented: the download gets three minutes and up to three attempts, and what a stuck one leaves
behind is ended first.
Validation: a node test with stand-ins that hang, fail, succeed and do not exist.

### 263 — A mountain of dirty ice
Review needs: a comet was listed as an ice world, and from close by it was one: a smooth ball with
strings tied to it. The note that a starting point is ready lay over the first discovery made in it.
Implemented: a small icy body on a stretched path is called a comet everywhere. It is drawn as a
tumbling rock of bright ice and dark dust, inside a glow of gas that grows as it nears the star.
From the ground the gas roars out in
fountains, and riding one past the star is the 52nd field guide entry. Pressing Run clears the last note, and nobody is told that a rock has no moons.
Validation: node tests; looked at a comet far out and beside the star.

### 264 — The clock on a small phone
Review needs: on a 320 pixel phone the line of time ran through the words "System age", and the pace
menu hung off the edge of the screen.
Implemented: the narrowest phones show the age and its unit without the heading, and everything beside
it fits.
Validation: measured and looked at 320, 360 and 390 pixels with a four digit age.

### 265 — Tails of light, not straw
Review needs: a comet's tail was eleven separate lines, and closer in it looked like a bundle of straw.
Implemented: two soft ribbons, a narrow blue one of gas straight away from the star and a wide pale one
of dust that bends behind the comet, each with fine streamers inside. They use the same buffer and draw
call as the trails, with a third as many pieces as before.
Validation: node tests; looked at a comet shower from far and near, and at one comet up close.

### 266 — A burst, and the news of it
Review needs: the sparks of a collision were straight sticks of one brightness, and the note that a rock
was on its way still lay over the line that told what it broke.
Implemented: each spark is a thin streak that glows near its head and comes to a point at both ends.
When there is news, a note that has had its moment makes room.
Validation: node tests; a browser test throws a world and reads the news; looked at both bursts.

### 267 — Room for the sky on a phone held sideways
Review needs: on a phone held sideways the scene was a slit 212 pixels high, with bars above and below
it, and "Watch it again" lay behind the first sighting.
Implemented: the counts float on the sky, the bars are slimmer and a heading that repeats the button
below it is gone, which gives the scene 288 pixels and brings distance and speed into view together.
The replay offer sits between the news and the sighting.
Validation: looked at 780, 844 and 932 pixels, a win and a collision; browser tests at that size.

### 268 — Who swallowed whom
Review needs: a gas giant thrown at Mars was told as "Mars swallows Sable and hardly notices". The world
that was there first keeps its identity, however small it was.
Implemented: when the newcomer is the heavier one, it swallows the other and takes its name.
The chronicle no longer says that a world swallowed a moon and hardly noticed when that moon became its
ring, and writes "the Moon" inside a sentence. A second sun is no longer called the largest world, at 100000 Earths.
Validation: node test with the masses both ways round and for the moon; read the story of a run with three throws.

### 269 — One row of controls on a small tablet
Review needs: at 768 pixels the zoom-out button stood alone on a second row, and two of the three counts
broke over two lines.
Implemented: tighter controls and counts between 761 and 840 pixels, so each fits one row.
Validation: measured the buttons at 768, 780, 820 and 844 pixels.

### 270 — The whole goal on a phone
Review needs: over the scene on a phone the goal of most challenges was cut short, often before the
number of years or the condition that mattered.
Implemented: the goal takes the lines it needs, without the challenge's name in front, and the controls and the news below it move down by as
much.
Validation: looked at all sixteen challenges at 390 pixels; a browser test checks that nothing is cut
and nothing overlaps.

### 271 — A page that stays put
Review needs: after a visit to Observe the page itself was three times as tall as the screen. Nothing
showed it, but a step with the keyboard or a scroll to a field could push the whole game off the top.
On a phone the atlas still cut the goal of a contract after two lines.
Implemented: each panel holds what is placed inside it, and a card has room for four lines.
Validation: a browser test walks through the panels of a running system on a phone and on a desktop.

### 272 — Names out of the glare
Review needs: from the ground the name of a small world was printed across the sun, and a note about the
system seen from above hung over the hills.
Implemented: a world beside the sun goes unnamed unless it is as large as the sun, and landing clears
the last note.
Validation: node test; looked at three skies again.
