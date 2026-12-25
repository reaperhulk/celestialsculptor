# Development and release

Install Rust using `rustup` (the checked-in toolchain pins Rust 1.90.0), Node 22,
and the matching WebAssembly binding generator:

```sh
cargo install wasm-bindgen-cli --version "$(node scripts/bindgen-version.mjs)" --locked
npm ci --ignore-scripts
cargo test --workspace --release --locked
npm run lint
npm run format:check
npm run build
npm test
npm run check
```

JavaScript, CSS and the Node scripts are formatted by Prettier (`npm run format`)
and linted by oxlint (`npm run lint`, warnings are errors). Rust uses rustfmt and
Clippy. `web/` is the readable source; `npm run build` copies it into `dist/`
with whitespace and syntax minified by esbuild, keeping identifier names so
browser stack traces and bug reports still name real functions. `npm run check`
regenerates the same output to confirm `dist/` is not stale.

The main test loop needs no browser or graphics device. `cargo run --release -p
celestial-sim --bin sculptor -- verify` plays all authored campaign fixtures and
emits JSON. `sculptor replay FILE` reconstructs an exported experiment. For a
regression, add the smallest reproducing replay and its expected behavior before
changing the physics. Compare native and WASM state with the Node parity suite.

## GitHub Actions and Pages

One-time repository setting: **Settings → Pages → Build and deployment → Source:
GitHub Actions**. The workflow token can deploy an enabled Pages site but cannot
enable Pages for a new repository. No personal token is stored in this project.

Every pull request and push to `main` runs these gates, in parallel jobs where
they are independent; deployment waits for all of them:

1. Rust format, warning-free Clippy, native physics/property/CLI tests in the
   release profile and again in the debug profile (integer overflow and debug
   assertions armed), 41 campaign fixtures covering a winning and a losing
   replay for every challenge, and a 120-case seeded outcome sweep.
2. JavaScript lint and format checks, a locked release WASM build,
   DOM/module/toolchain/style/payload contracts, and Node tests of actual WASM,
   native parity, replay, memory and worker behavior.
3. Chromium integration at seven viewports, Firefox and WebKit engine tests,
   graphics fallback/recovery, keyboard and touch-related controls, persistence,
   and representative desktop/phone screenshots. Behaviour runs at desktop and
   phone; tests tagged `@layout` run at all seven viewports, and tests
   tagged `@alone` hold a time budget and run last, by themselves. Benchmarks and the
   scalar/SIMD bit-for-bit comparison run after the native checks, and each
   600-year qualification run has its own machine.
4. A release inventory and upload of the exact tested Pages artifact.
5. On a successful `main` build, OIDC Pages deployment and verification of the
   public directory entrypoint, revision, every asset hash and WASM MIME type.

PRs never deploy. Main builds finish once active; newer pending main commits
replace older pending builds. This keeps continuous pushes from interrupting an
active release, so `cancel-in-progress` is enabled only for pull requests.
Superseded PR builds are cancelled. Failed gates keep the last successful Pages
release available.

Run the browser layer locally on a machine that supports browser processes:

```sh
npm run build
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
```

Artifacts in the Actions run include `simulation-results`, `performance-results`,
`ui-previews`, `browser-report` (the Playwright JSON report, which records every
retry so flaky tests are visible rather than absorbed), `release-report`, and
failure traces/screenshots when relevant.
`npm run report` describes the current build. Local builds record whether their
source had uncommitted changes, so bug reports distinguish them from a clean
release. `npm run verify` is the complete graphics-independent development gate.

The Pages URL redirects to the owner's configured domain:
[Play the game](https://langui.sh/celestialsculptor/).
All assets are relative, including module workers and WASM, so repository-subpath
hosting works without a router, backend, COOP/COEP headers or external CDN assets.

For a bad release, identify the offending source commit in Actions and create a
normal `git revert` commit on `main`. The same gates build and deploy the revert;
never force-push shared history or manually patch `dist`. To investigate first,
use **Help → Export bug report**, then run `sculptor replay FILE`. The JSON output
includes orbits, energy, momenta, mass accounting and work usage. Preserve the
smallest reproducing replay as a regression before changing physics.

`docs/ITERATIONS.md` records the original 100 review/implementation iterations and follow-up releases and their verification
evidence. Every numbered iteration is committed and pushed with its corresponding
entry. The campaign and sandbox run entirely locally; exports stay on the player's
device unless they choose to share a file.

## Payload size and runtime budgets

Speed comes before download size. `payload-targets.json` sets targets for the
uncompressed runtime assets (1.5 MB in all, WASM 900 KB, JavaScript 340 KB);
`npm run check` and the release report measure the minified `dist/` output
against them and warn, without failing, when one is exceeded. Keep size down by
review: prefer the smaller of two equally fast changes, and never trade speed for
bytes. Timing benchmarks remain informational because CI runners vary: compare
8/32/64-body stepping and snapshot costs in the Actions summary and downloaded
`performance-results` artifact. The game separately bounds bodies, ticks, commands,
work units, trail vertices, request lifetime and audio voices.

`npm run audit` checks the complete numbered design history for continuity and review, implementation and validation evidence. It is also part of `npm run verify` and CI.

## Device performance checks

Open `https://langui.sh/celestialsculptor/?fps=1` on the target iPhone or iPad.
Use High rendering detail, generate a 32-body chaotic system, and run at 1× and 16×.
Pan and pinch while it runs, then generate a moon family and follow its giant.
Record rendered FPS and p95 intervals after the first few seconds; a 60-fps target
has about 16.7 ms between frames. Draw CPU timing excludes GPU execution, while
rendered-frame intervals expose visible stalls. Paused scenes intentionally render
at 30 fps; Battery saver also caps running scenes at 30 fps. Backgrounding pauses
the simulation and clears stale timing samples on return.

Export a bug report while the overlay is enabled to include the replay, build,
browser, viewport, DPR, camera and latest performance sample. Measure a sustained
run on real hardware before making a device-level 60-fps claim. CI software graphics
and Linux CPU benchmarks do not establish Apple GPU or thermal behavior.
