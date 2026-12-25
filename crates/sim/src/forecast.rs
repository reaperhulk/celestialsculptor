//! What a launch or a burn would do: the same physics, run ahead on a scratch copy.
use crate::*;

/// Longest look-ahead, in years, and its bound in pairwise work.
pub const FORECAST_YEARS: f64 = 10.;
const FORECAST_WORK: f64 = 6e6;
const FORECAST_POINTS: u64 = 240;

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Fate {
    /// Still on a calm orbit at the horizon.
    Calm,
    /// Bound, but too stretched or disturbed to count as calm.
    Bound,
    /// Unbound at the horizon, or already gone.
    Escape,
    /// Fell into the star.
    Star,
    /// Touched another body.
    Contact,
}
#[derive(Clone, Debug, Serialize)]
pub struct Forecast {
    pub fate: Fate,
    /// The other body in a contact.
    pub other: Option<u32>,
    /// Years from now to the fate, or to the horizon.
    pub years: f64,
    /// Whether the whole orbit lies in the habitable band at the horizon.
    pub habitable: bool,
    /// Existing worlds and moons that this launch's future loses.
    pub lost: Vec<u32>,
    /// On a grand tour, how near this flight comes to each world left to see.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub approaches: Vec<tour::Approach>,
    /// Positions relative to the star, oldest first.
    pub path: Vec<V2>,
}
impl World {
    /// Run a launch or a burn ahead without touching this world. About one and a
    /// quarter turns are shown: enough to aim, not enough to settle long-term fate.
    pub fn forecast(&mut self, command: Command) -> Result<Forecast, SimError> {
        let id = match command {
            Command::Launch { .. } | Command::LaunchMass { .. } | Command::LaunchVector { .. } => {
                self.next_id
            }
            Command::Nudge { id, .. } => id,
            _ => {
                return Err(SimError::Invalid(
                    "Only launches and burns can be forecast".into(),
                ))
            }
        };
        self.run_ahead(Some(command), id)
    }
    /// Where an existing body is heading if nothing more is done.
    pub fn outlook(&mut self, id: u32) -> Result<Forecast, SimError> {
        if id == 0 || !self.bodies.iter().any(|b| b.id == id) {
            return Err(SimError::Invalid(
                "That world is no longer in this system".into(),
            ));
        }
        self.run_ahead(None, id)
    }
    fn run_ahead(&mut self, command: Option<Command>, id: u32) -> Result<Forecast, SimError> {
        if self.bodies.len() >= MISSION_MAX_BODIES {
            return Err(SimError::Capacity(
                "This system is too crowded to forecast".into(),
            ));
        }
        // Recorded history can dwarf the bodies; the scratch world starts without it.
        let history = std::mem::take(&mut self.history);
        let mut world = self.clone();
        self.history = history;
        world.foreseen = true;
        // Existing worlds are watched a little longer: their question is what comes next.
        let shortest = match &command {
            None | Some(Command::Nudge { .. }) => 4.,
            _ => 1.,
        };
        if let Some(command) = command {
            world.apply(command)?;
        }
        // A probe is worth following to the end, not for one lap.
        let shortest = if world.touring() { 8. } else { shortest };
        let period = world
            .bodies
            .iter()
            .find(|b| b.id == id)
            .and_then(|b| world.orbit(b).period_years)
            .unwrap_or(FORECAST_YEARS);
        let bodies = world.bodies.len() as f64;
        let cost = bodies * bodies * f64::from(world.minimum_substeps) / 4.;
        let ticks =
            ((period * 1.25).clamp(shortest, FORECAST_YEARS) / DT).min(FORECAST_WORK / cost);
        let ticks = (ticks as u64).max(64);
        let stride = ticks.div_ceil(FORECAST_POINTS);
        let before: Vec<u32> = self
            .bodies
            .iter()
            .filter(|b| b.kind != Kind::Dust)
            .map(|b| b.id)
            .collect();
        let mut result = Forecast {
            fate: Fate::Bound,
            other: None,
            years: 0.,
            habitable: false,
            lost: vec![],
            approaches: vec![],
            path: vec![],
        };
        let mut seen = world.next_event;
        let mut ended = false;
        for tick in 0..=ticks {
            if let Some(body) = world.bodies.iter().find(|b| b.id == id) {
                if tick % stride == 0 || tick == ticks {
                    result.path.push(body.pos.minus(world.bodies[0].pos));
                }
            }
            if tick == ticks || world.exhausted() {
                break;
            }
            world.step();
            result.years = (world.tick - self.tick) as f64 * DT;
            world.note_approaches(&self.visited, id, &mut result);
            for event in world.events.iter().filter(|e| e.id >= seen) {
                let consumed = event.impact.as_ref().and_then(|i| i.consumed);
                let partner = event.impact.as_ref().map(|_| event.body);
                let fate = match event.kind {
                    EventKind::Absorb if event.body == id => Fate::Star,
                    EventKind::Escape if event.body == id => Fate::Escape,
                    EventKind::Collision | EventKind::Graze | EventKind::Disruption
                        if event.body == id
                            || consumed == Some(id)
                            || event
                                .impact
                                .as_ref()
                                .is_some_and(|i| i.remnants.contains(&id))
                            || !world.bodies.iter().any(|b| b.id == id) =>
                    {
                        Fate::Contact
                    }
                    _ => continue,
                };
                result.fate = fate;
                if fate == Fate::Contact {
                    // Both members of a graze or break-up are listed as remnants.
                    let survivor = event
                        .impact
                        .as_ref()
                        .and_then(|i| i.remnants.iter().copied().find(|r| *r != id));
                    result.other = if event.body == id {
                        consumed.or(survivor)
                    } else {
                        partner
                    };
                }
                if let Some(at) = event.position {
                    result.path.push(at.minus(world.bodies[0].pos));
                }
                ended = true;
                break;
            }
            seen = world.next_event;
            if ended {
                break;
            }
        }
        if !ended {
            let body = world.bodies.iter().find(|b| b.id == id);
            let Some(body) = body else {
                return Ok(result);
            };
            let orbit = world.orbit(body);
            result.habitable = orbit.habitable;
            result.fate = if !orbit.bound {
                Fate::Escape
            } else if orbit.calm {
                Fate::Calm
            } else {
                Fate::Bound
            };
        }
        result.lost = before
            .into_iter()
            .filter(|id| !world.bodies.iter().any(|b| b.id == *id))
            .collect();
        Ok(result)
    }
}
