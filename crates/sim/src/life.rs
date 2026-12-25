//! Life on calm worlds. A rocky or icy world whose whole orbit stays in the
//! habitable band grows seas, forests, cities and starships in turn; a failing
//! climate undoes it faster, and a heavy impact at once. Life only watches: it
//! never feeds back into motion, matter or a challenge.
use crate::*;

/// Ticks between looks at the climate, an eighth of a year.
const LOOK: u64 = 64;
const YEAR: u32 = 512;
/// Calm years at which each stage begins.
pub const STAGES: [u32; 4] = [5, 15, 40, 80];
/// Years undone by each year outside the band.
const DECLINE: u32 = 4;
/// An impactor this heavy, as a share of the world it strikes, ends everything.
const EXTINCTION: f64 = 0.3;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Life {
    pub id: u32,
    /// Calm climate so far, in ticks. It stops counting at the last stage.
    pub ticks: u32,
}
impl Life {
    pub fn stage(&self) -> usize {
        STAGES
            .iter()
            .filter(|&&years| self.ticks >= years * YEAR)
            .count()
    }
    pub fn valid(&self) -> bool {
        self.id != 0 && self.ticks <= STAGES[3] * YEAR
    }
}

impl World {
    /// Gives a world that was here before the player `years` of history.
    pub(crate) fn settle(&mut self, id: u32, years: u32) {
        self.life.push(Life {
            id,
            ticks: years.min(STAGES[3]) * YEAR,
        });
    }
    pub(crate) fn observe_life(&mut self) {
        if !self.tick.is_multiple_of(LOOK) {
            return;
        }
        let zone = self.zone();
        let companions = self.companions();
        let mut next = vec![];
        let mut news = vec![];
        for body in self.bodies.iter().skip(1) {
            if !matches!(body.kind, Kind::Rocky | Kind::Ice) {
                continue;
            }
            let known = self.life.iter().find(|l| l.id == body.id);
            // Most of a crowd is nowhere near the band and has nothing to lose.
            let distance = body.pos.minus(self.bodies[0].pos).norm();
            if known.is_none() && !(zone.0 * 0.8..=zone.1 * 1.2).contains(&distance) {
                continue;
            }
            let calm = match self.moon_orbit(body) {
                Some(orbit) => orbit.habitable,
                None => self.orbit_among(body, &companions, zone).habitable,
            };
            let before = known.copied().unwrap_or(Life {
                id: body.id,
                ticks: 0,
            });
            let ticks = if calm {
                (before.ticks + LOOK as u32).min(STAGES[3] * YEAR)
            } else {
                before.ticks.saturating_sub(LOOK as u32 * DECLINE)
            };
            let now = Life { ticks, ..before };
            let id = body.id;
            if now.stage() > before.stage() {
                news.push((
                    id,
                    match now.stage() {
                        1 => format!("Rain fills the first seas of World {id}"),
                        2 => format!("Forests spread across World {id}"),
                        3 => format!("City lights shine on the night side of World {id}"),
                        _ => format!("Ships from World {id} reach their first orbit"),
                    },
                ));
            } else if before.stage() > 0 && now.stage() == 0 {
                news.push((
                    id,
                    format!("The climate of World {id} failed, and its seas are gone"),
                ));
            }
            if ticks > 0 {
                next.push(now);
            }
        }
        self.life = next;
        for (id, text) in news {
            self.emit(EventKind::Life, id, text);
        }
    }
    /// What an impact of `share` times its own mass leaves alive on world `id`.
    pub(crate) fn scar(&mut self, id: u32, share: f64) {
        let Some(at) = self.life.iter().position(|l| l.id == id) else {
            return;
        };
        let before = self.life[at];
        let kept = (1. - share / EXTINCTION).max(0.);
        let now = Life {
            ticks: (f64::from(before.ticks) * kept) as u32,
            ..before
        };
        if now.ticks == 0 {
            self.life.remove(at);
        } else {
            self.life[at] = now;
        }
        if before.stage() > 0 && now.stage() == 0 {
            self.emit(
                EventKind::Life,
                id,
                format!("The impact ended life on World {id}"),
            );
        }
    }
}
