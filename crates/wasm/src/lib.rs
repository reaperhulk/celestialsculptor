use celestial_sim::{Body, Command, Config, Event, Orbit, Replay, Status, World, MISSIONS};
use serde::Serialize;

/// What a run is working towards; both forms share their field names.
#[derive(Serialize)]
#[serde(untagged)]
enum Goalpost {
    Mission(celestial_sim::Mission),
    Contract(celestial_sim::contracts::Definition),
}
#[derive(Serialize)]
struct Snapshot<'a> {
    rules_version: u32,
    physics_substeps: u32,
    burns_available: bool,
    moons_available: bool,
    observation_stamp: (u64, usize, u32),
    assessment: celestial_sim::assessment::Assessment,
    mission_definition: Option<Goalpost>,
    resonances: &'a [celestial_sim::resonance::Resonance],
    life: &'a [celestial_sim::life::Life],
    #[serde(skip_serializing_if = "<[_]>::is_empty")]
    names: &'a [celestial_sim::names::Name],
    #[serde(skip_serializing_if = "<[_]>::is_empty")]
    rings: &'a [celestial_sim::ring::Ring],
    #[serde(skip_serializing_if = "<[_]>::is_empty")]
    visited: &'a [u32],
    #[serde(skip_serializing_if = "Option::is_none")]
    star_age: Option<celestial_sim::aging::Age>,
    #[serde(skip_serializing_if = "Option::is_none")]
    bodies: Option<&'a [Body]>,
    status: Status,
    events: &'a [Event],
    tick: u64,
    config: &'a Config,
    orbits: Vec<(u32, Orbit)>,
    moon_orbits: Vec<(u32, Orbit)>,
}
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn save_version() -> u32 {
    celestial_sim::SAVE_VERSION
}

/// Build provenance for headless differential tests and performance reports.
#[wasm_bindgen]
pub fn gravity_backend() -> String {
    if cfg!(all(target_arch = "wasm32", target_feature = "simd128")) {
        "wasm-simd-f64x2".into()
    } else {
        "scalar-f64".into()
    }
}

/// Isolated collisionless qualification; cannot mutate a gameplay world.
#[wasm_bindgen]
pub struct OrbitProbe {
    inner: celestial_sim::benchmark::OrbitProbe,
}
#[wasm_bindgen]
impl OrbitProbe {
    #[wasm_bindgen(constructor)]
    pub fn new(state: &[f64], exact: bool) -> Result<OrbitProbe, JsValue> {
        Ok(Self {
            inner: celestial_sim::benchmark::OrbitProbe::new(state, exact).map_err(js_error)?,
        })
    }
    pub fn advance(&mut self, ticks: f64) -> Result<(), JsValue> {
        if !ticks.is_finite() || ticks.fract() != 0. || !(0.0..=512.0).contains(&ticks) {
            return Err(js_error("Use 0–512 whole orbital probe ticks"));
        }
        self.inner.advance(ticks as u32);
        Ok(())
    }
    pub fn advance_refined(&mut self, ticks: u32, substeps: u32) -> Result<(), JsValue> {
        if ticks > 512 || ![2, 4, 8, 16, 32, 64].contains(&substeps) {
            return Err(js_error("Invalid orbital refinement"));
        }
        if self.inner.wisdom_holman() {
            return Err(js_error(
                "Tree-sized probes integrate with the Wisdom–Holman split; use advance",
            ));
        }
        self.inner.advance_refined(ticks, substeps);
        Ok(())
    }
    pub fn state(&self) -> Vec<f64> {
        self.inner.state()
    }
}

#[wasm_bindgen]
pub struct Simulation {
    world: World,
    reconstruction: Option<celestial_sim::replay::Reconstruction>,
    rebuild: bool,
}

/// A gravity helper's kernel: the owner's partition, a subset of its subtrees.
#[wasm_bindgen]
pub struct ForceHelper {
    inner: celestial_sim::gravity::ForceHelper,
}
#[wasm_bindgen]
impl ForceHelper {
    #[wasm_bindgen(constructor)]
    pub fn new() -> ForceHelper {
        Self {
            inner: celestial_sim::gravity::ForceHelper::new(),
        }
    }
    pub fn compute(
        &mut self,
        state: &[f64],
        rebuild: bool,
        owned: &[u32],
    ) -> Result<Vec<f64>, JsValue> {
        self.inner.compute(state, rebuild, owned).map_err(js_error)
    }
}
impl Default for ForceHelper {
    fn default() -> Self {
        Self::new()
    }
}

fn js_error(e: impl ToString) -> JsValue {
    JsValue::from_str(&e.to_string())
}

#[wasm_bindgen]
impl Simulation {
    #[wasm_bindgen(constructor)]
    pub fn new(config: &str) -> Result<Simulation, JsValue> {
        if config.len() > 1024 {
            return Err(js_error("Configuration exceeds 1 KB"));
        }
        let config: Config = serde_json::from_str(config).map_err(js_error)?;
        Ok(Self {
            world: World::new(config).map_err(js_error)?,
            reconstruction: None,
            rebuild: true,
        })
    }
    /// Run one launch or burn ahead on a scratch copy; this world is unchanged.
    pub fn forecast(&mut self, command: &str) -> Result<String, JsValue> {
        if command.len() > 2048 {
            return Err(js_error("Command exceeds 2 KB"));
        }
        let command: Command = serde_json::from_str(command).map_err(js_error)?;
        let forecast = self.world.forecast(command).map_err(js_error)?;
        serde_json::to_string(&forecast).map_err(js_error)
    }
    /// Run an existing body ahead with nothing more done; this world is unchanged.
    pub fn outlook(&mut self, id: u32) -> Result<String, JsValue> {
        let forecast = self.world.outlook(id).map_err(js_error)?;
        serde_json::to_string(&forecast).map_err(js_error)
    }
    pub fn command(&mut self, command: &str) -> Result<(), JsValue> {
        if command.len() > 2048 {
            return Err(js_error("Command exceeds 2 KB"));
        }
        let command: Command = serde_json::from_str(command).map_err(js_error)?;
        self.world.apply(command).map_err(js_error)
    }
    pub fn advance(&mut self, ticks: f64) -> Result<(), JsValue> {
        if !ticks.is_finite() || ticks.fract() != 0.0 || !(0.0..=512.0).contains(&ticks) {
            return Err(js_error("Use a whole number of ticks from 0 to 512"));
        }
        if self.world.tick_pending() {
            return Err(js_error("A tick is waiting for its forces"));
        }
        self.world.advance(ticks as u32);
        Ok(())
    }
    /// Begin one tick whose gravity is evaluated by helpers. Returns 1 when a
    /// force request is pending, 0 when the tick completed without one.
    pub fn tick_start(&mut self) -> u32 {
        if self.world.tick_pending() {
            return 1;
        }
        match self.world.tick_begin(self.world.substeps(), true) {
            Some(rebuild) => {
                self.rebuild = rebuild;
                1
            }
            None => 0,
        }
    }
    /// Whether helpers must re-partition for the pending request.
    pub fn force_rebuild(&self) -> bool {
        self.rebuild
    }
    /// The pending request as `[x…, y…, mass…]`.
    pub fn force_request(&mut self) -> Vec<f64> {
        self.world.force_request()
    }
    /// Stage the pending request and compute the subtrees the owner keeps for
    /// itself while helpers work on theirs. Call before `tick_forces`.
    pub fn force_compute_owned(&mut self, owned: &[u32]) -> Result<(), JsValue> {
        if !self.world.tick_pending() {
            return Err(js_error("No tick is waiting for forces"));
        }
        if !self.world.force_compute_owned(owned, self.rebuild) {
            return Err(js_error("The request could not be staged"));
        }
        Ok(())
    }
    /// Continue the pending tick with the helpers' subtree records, in any
    /// order. Returns 1 for another request, 0 when the tick is done.
    pub fn tick_forces(&mut self, helpers: &[f64]) -> Result<u32, JsValue> {
        if !self.world.tick_pending() {
            return Err(js_error("No tick is waiting for forces"));
        }
        if !self.world.force_reduce(helpers) {
            return Err(js_error("Helper output does not match this request"));
        }
        Ok(self.continue_tick())
    }
    /// Evaluate the pending request in the engine and continue.
    pub fn tick_local(&mut self) -> u32 {
        match self.world.tick_local(self.rebuild) {
            Some(rebuild) => {
                self.rebuild = rebuild;
                1
            }
            None => 0,
        }
    }
    fn continue_tick(&mut self) -> u32 {
        match self.world.tick_resume() {
            Some(rebuild) => {
                self.rebuild = rebuild;
                1
            }
            None => 0,
        }
    }

    pub fn snapshot(&self) -> String {
        self.snapshot_selected(None)
    }
    pub fn compact_snapshot(&self, selected: u32) -> String {
        self.snapshot_selected(Some(selected))
    }
    /// Version 1 display wire format: twenty exact f64 values per body.
    pub fn body_frame(&self) -> Vec<f64> {
        self.world
            .bodies
            .iter()
            .flat_map(|b| {
                [
                    f64::from(b.id),
                    match b.kind {
                        celestial_sim::Kind::Star => 0.,
                        celestial_sim::Kind::Rocky => 1.,
                        celestial_sim::Kind::Ice => 2.,
                        celestial_sim::Kind::Giant => 3.,
                        celestial_sim::Kind::Dust => 4.,
                        celestial_sim::Kind::Dwarf => 5.,
                    },
                    b.mass,
                    b.radius,
                    b.pos.x,
                    b.pos.y,
                    b.vel.x,
                    b.vel.y,
                    b.spin,
                    b.material.rock,
                    b.material.ice,
                    b.material.gas,
                    b.birth_mass,
                    f64::from(b.initially_bound),
                    b.parent.map_or(-1., f64::from),
                    b.origin_parent.map_or(-1., f64::from),
                    b.rotation,
                    f64::from(b.mergers),
                    f64::from(b.debris_origin),
                    b.migration_rate,
                ]
            })
            .collect()
    }
    pub fn force_snapshot(&mut self, exact: bool) -> Vec<f64> {
        self.world
            .sample_forces(exact)
            .iter()
            .flat_map(|a| [a.x, a.y])
            .collect()
    }
    pub fn benchmark_gravity(&mut self, exact: bool, repeats: f64) -> Result<f64, JsValue> {
        if !repeats.is_finite() || repeats.fract() != 0. || !(1.0..=16.0).contains(&repeats) {
            return Err(js_error("Use 1–16 force samples"));
        }
        let mut checksum = 0.;
        for _ in 0..repeats as u32 {
            checksum += std::hint::black_box(self.world.sample_forces(exact))[0].x;
        }
        Ok(checksum)
    }
    pub fn body_count(&self) -> u32 {
        self.world.bodies.len() as u32
    }
    /// Cheap change detectors for the worker's per-turn bookkeeping.
    pub fn tick(&self) -> f64 {
        self.world.tick as f64
    }
    pub fn command_count(&self) -> u32 {
        self.world.commands.len() as u32
    }
    pub fn flags(&self) -> u8 {
        u8::from(self.world.completed) | (u8::from(self.world.exhausted()) << 1)
    }
    /// Large histories are requested explicitly, never copied with each display snapshot.
    pub fn balances(&self) -> String {
        serde_json::to_string(&self.world.balances()).expect("finite balances")
    }
    pub fn observations(&self) -> String {
        serde_json::to_string(&self.world.history).expect("finite observations")
    }
    pub fn observation_view(&self, body: u32, inner: u32, outer: u32) -> String {
        serde_json::to_string(&self.world.history.view(body, inner, outer)).expect("finite view")
    }
    pub fn event_serial(&self) -> u32 {
        self.world
            .events
            .iter()
            .rev()
            .find(|e| e.kind.is_physical())
            .map_or(0, |e| e.id)
    }
    pub fn export_replay(&self) -> String {
        serde_json::to_string(&self.world.replay()).expect("finite replay")
    }
    pub fn checkpoint(&self) -> Result<String, JsValue> {
        self.world.checkpoint().map_err(js_error)
    }
    pub fn session_checkpoint(&self) -> Result<String, JsValue> {
        self.world.session_checkpoint().map_err(js_error)
    }

    pub fn restore_session(&mut self, checkpoint: &str, replay: &str) -> Result<(), JsValue> {
        if replay.len() > 512_000 {
            return Err(js_error("Experiment file is too large"));
        }
        let replay: Replay = serde_json::from_str(replay).map_err(js_error)?;
        self.world = celestial_sim::World::from_session(checkpoint, &replay).map_err(js_error)?;
        self.reconstruction = None;
        Ok(())
    }
    pub fn begin_checkpoint_import(
        &mut self,
        checkpoint: &str,
        replay: &str,
    ) -> Result<(), JsValue> {
        if replay.len() > 512_000 {
            return Err(js_error("Experiment file is too large"));
        }
        let replay: Replay = serde_json::from_str(replay).map_err(js_error)?;
        self.reconstruction = Some(
            celestial_sim::replay::Reconstruction::from_checkpoint(replay, checkpoint)
                .map_err(js_error)?,
        );
        Ok(())
    }
    /// Rebuild off to the side in bounded slices; no partial or untrusted state
    /// replaces the live world, and no single call replays a whole experiment.
    /// Undo, rewind and timeline review are edited replays imported this way.
    pub fn begin_import(&mut self, input: &str) -> Result<(), JsValue> {
        if input.len() > 512_000 {
            return Err(js_error("Experiment file is too large"));
        }
        let replay: Replay = serde_json::from_str(input).map_err(js_error)?;
        self.reconstruction =
            Some(celestial_sim::replay::Reconstruction::new(replay).map_err(js_error)?);
        Ok(())
    }
    pub fn advance_import(&mut self, ticks: f64) -> Result<bool, JsValue> {
        if !ticks.is_finite() || ticks.fract() != 0.0 || !(1.0..=512.0).contains(&ticks) {
            return Err(js_error("Use a whole number of ticks from 1 to 512"));
        }
        let pending = self
            .reconstruction
            .as_mut()
            .ok_or_else(|| js_error("No reconstruction in progress"))?;
        let done = pending.advance(ticks as u32).map_err(js_error)?;
        if done {
            self.world = self
                .reconstruction
                .take()
                .expect("active reconstruction")
                .finish()
                .map_err(js_error)?;
        }
        Ok(done)
    }
    pub fn import_tick(&self) -> f64 {
        self.reconstruction
            .as_ref()
            .map_or(self.world.tick, |r| r.tick()) as f64
    }
}

#[wasm_bindgen]
pub fn missions() -> String {
    serde_json::to_string(&MISSIONS).expect("mission data")
}
/// Launch speed limit, as a fraction of circular speed, outside challenges
/// that set a lower one.
/// Name, brief and terms of one contract, as shown before it starts.
#[wasm_bindgen]
pub fn contract(number: u32) -> Result<String, JsValue> {
    if !celestial_sim::contracts::valid(number) {
        return Err(js_error("Unknown contract"));
    }
    let definition = celestial_sim::contracts::plan(number).definition();
    serde_json::to_string(&definition).map_err(js_error)
}
#[wasm_bindgen]
pub fn launch_speed() -> f64 {
    celestial_sim::LAUNCH_SPEED
}

/// Isolated force-kernel benchmark; it cannot modify a live simulation.
#[cfg(feature = "benchmarks")]
#[wasm_bindgen]
pub struct GravityProbe {
    inner: celestial_sim::benchmark::ForceProbe,
}
#[cfg(feature = "benchmarks")]
#[wasm_bindgen]
impl GravityProbe {
    #[wasm_bindgen(constructor)]
    pub fn new(
        count: u32,
        seed: u32,
        cluster: bool,
        star_mass: f64,
    ) -> Result<GravityProbe, JsValue> {
        if !(2..=8192).contains(&count)
            || !star_mass.is_finite()
            || !(0.0..=1.5).contains(&star_mass)
        {
            return Err(JsValue::from_str("Invalid gravity benchmark configuration"));
        }
        Ok(Self {
            inner: celestial_sim::benchmark::ForceProbe::new(
                count as usize,
                seed,
                cluster,
                star_mass,
            ),
        })
    }
    pub fn run(&mut self, theta: f64, repeats: u32) -> Result<f64, JsValue> {
        if !theta.is_finite() || !(-1.0..=0.7).contains(&theta) || !(1..=128).contains(&repeats) {
            return Err(JsValue::from_str("Invalid gravity benchmark workload"));
        }
        Ok(self.inner.run(theta, repeats))
    }
    pub fn forces(&self) -> Vec<f64> {
        self.inner.output.iter().flat_map(|a| [a.x, a.y]).collect()
    }
    pub fn run_config(&mut self, theta: f64, leaf_size: u32, repeats: u32) -> Result<f64, JsValue> {
        if !theta.is_finite()
            || !(-1.0..=0.7).contains(&theta)
            || ![2, 4, 8, 16, 32].contains(&leaf_size)
            || !(1..=128).contains(&repeats)
        {
            return Err(JsValue::from_str("Invalid gravity benchmark workload"));
        }
        Ok(self.inner.run_config(theta, leaf_size as usize, repeats))
    }
    pub fn particles(&self) -> Vec<f64> {
        (0..self.inner.x.len())
            .flat_map(|i| [self.inner.x[i], self.inner.y[i], self.inner.mass[i]])
            .collect()
    }
    pub fn run_error_controlled(
        &mut self,
        theta: f64,
        tolerance: f64,
        repeats: u32,
    ) -> Result<(), JsValue> {
        if !theta.is_finite()
            || !(0.1..=0.7).contains(&theta)
            || !tolerance.is_finite()
            || !(1e-6..=0.01).contains(&tolerance)
            || !(1..=128).contains(&repeats)
        {
            return Err(JsValue::from_str("Invalid force-error experiment"));
        }
        self.inner.run_error_controlled(theta, tolerance, repeats);
        Ok(())
    }
    pub fn statistics(&self) -> String {
        self.inner.statistics().to_string()
    }
}

impl Simulation {
    fn snapshot_selected(&self, selected: Option<u32>) -> String {
        let host = selected
            .and_then(|id| self.world.bodies.iter().find(|b| b.id == id))
            .and_then(|b| b.parent);
        let included = |b: &&Body| {
            selected.is_none_or(|id| b.id == id || Some(b.id) == host || b.parent == Some(id))
        };
        let limit = if selected.is_some() { 65 } else { usize::MAX };
        let status = self.world.status();
        let (companions, zone) = (self.world.companions(), self.world.zone());
        let assessment = self.world.assessment(&status);
        serde_json::to_string(&Snapshot {
            assessment,
            rules_version: celestial_sim::SAVE_VERSION,
            physics_substeps: self.world.substeps(),
            burns_available: self.world.burns_available(),
            moons_available: self.world.moons_available(),
            observation_stamp: (
                self.world.history.recent.last().map_or(0, |f| f.tick),
                self.world.commands.len(),
                self.world.history.events.last().map_or(0, |e| e.id),
            ),
            mission_definition: match self.world.contract() {
                Some(plan) => Some(Goalpost::Contract(plan.definition())),
                None => self.world.mission().map(Goalpost::Mission),
            },
            resonances: &self.world.resonances,
            life: &self.world.life,
            names: &self.world.names,
            rings: &self.world.rings,
            visited: &self.world.visited,
            star_age: self.world.star_age(),
            bodies: selected.is_none().then_some(self.world.bodies.as_slice()),
            status,
            events: &self.world.events,
            tick: self.world.tick,
            config: &self.world.config,
            moon_orbits: self
                .world
                .bodies
                .iter()
                .filter(included)
                .take(limit)
                .filter_map(|b| self.world.moon_orbit(b).map(|o| (b.id, o)))
                .collect(),
            orbits: self
                .world
                .bodies
                .iter()
                .skip(1)
                .filter(included)
                .take(limit)
                .map(|body| (body.id, self.world.orbit_among(body, &companions, zone)))
                .collect(),
        })
        .expect("finite snapshot")
    }
}
