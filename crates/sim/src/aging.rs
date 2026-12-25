//! The old age of a star, on request and hurried along: it swells and brightens,
//! swallowing whatever is close, then blows its outer layers away until only a
//! white dwarf is left. Lost matter leaves with the star's own motion, so the
//! pull on every world eases and its orbit widens.
//!
//! A star can also go out: all of it falls into a black hole at once. Its mass stays,
//! so no orbit changes, but its light is gone and so is the green band. Or it blows itself
//! apart and most of its mass is gone at once: a world on a round orbit is then too fast
//! to be held, and only one lingering far out on a long orbit may stay.
use crate::*;

/// Ticks of growing before the outer layers go.
const SWELL: u64 = 20 * 512;
/// Ticks over which they are shed.
const SHED: u64 = 6 * 512;
/// Mass changes only on whole integrator steps.
const EVERY: u64 = split::STEP_TICKS;
/// What one such step leaves behind: 0.54 of the star after all of them.
const KEPT: f64 = 0.999_197_996_07;
/// How far a giant reaches, in AU for each solar mass.
const REACH: f64 = 0.95;
/// How far out the green band moves at the brightest.
const BRIGHTEST: f64 = 4.;
/// A dwarf is drawn, and struck, larger than life like everything else here.
const DWARF_RADIUS: f64 = 0.02;
/// Whatever comes this close to a black hole is gone. Far larger than a real one.
pub(crate) const HOLE_RADIUS: f64 = 0.02;
/// The little light left around one puts the green band inside the hole itself.
const EMBER: f64 = 0.01;
/// What an exploding star leaves behind. Half would be the limit for a round orbit.
const REMNANT: f64 = 0.35;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Stage {
    Giant,
    Shedding,
    Dwarf,
    Hole,
    Pulsar,
}
/// Where an old star is in its last days, and how far through that stage.
#[derive(Clone, Copy, Debug, Serialize, PartialEq)]
pub struct Age {
    pub stage: Stage,
    pub progress: f64,
    /// Since the core gave out, or since the light went out.
    pub years: f64,
}

impl World {
    pub fn star_age(&self) -> Option<Age> {
        if let Some(since) = self.dark_since {
            return Some(Age {
                stage: Stage::Hole,
                progress: 1.,
                years: (self.tick - since) as f64 * DT,
            });
        }
        if let Some(since) = self.burst_since {
            return Some(Age {
                stage: Stage::Pulsar,
                progress: 1.,
                years: (self.tick - since) as f64 * DT,
            });
        }
        let t = self.tick - self.aging_since?;
        let (stage, progress) = if t < SWELL {
            (Stage::Giant, t as f64 / SWELL as f64)
        } else if t < SWELL + SHED {
            (Stage::Shedding, (t - SWELL) as f64 / SHED as f64)
        } else {
            (Stage::Dwarf, 1.)
        };
        Some(Age {
            stage,
            progress,
            years: t as f64 * DT,
        })
    }
    /// How much farther out the green band lies than the star's mass alone would put it.
    pub(crate) fn glow(&self) -> f64 {
        let swollen = match self.star_age() {
            Some(Age {
                stage: Stage::Hole | Stage::Pulsar,
                ..
            }) => return EMBER,
            Some(Age {
                stage: Stage::Giant,
                progress,
                ..
            }) => progress * progress,
            Some(Age {
                stage: Stage::Shedding,
                progress,
                ..
            }) => 1. - progress,
            _ => 0.,
        };
        1. + (BRIGHTEST - 1.) * swollen
    }
    pub(crate) fn apply_age_star(&mut self) -> Result<(), SimError> {
        if !self.config.is_sandbox() {
            return Err(SimError::Locked(
                "Only a star in the sandbox can grow old".into(),
            ));
        }
        if self.star_age().is_some() {
            return Err(SimError::Invalid("This star is already old".into()));
        }
        self.aging_since = Some(self.tick);
        self.emit(
            EventKind::Star,
            0,
            "The star has used up its core. It begins to swell and brighten".into(),
        );
        Ok(())
    }
    pub(crate) fn apply_collapse(&mut self) -> Result<(), SimError> {
        if !self.config.is_sandbox() {
            return Err(SimError::Locked(
                "Only a star in the sandbox can collapse".into(),
            ));
        }
        if self.dark_since.is_some() {
            return Err(SimError::Invalid(
                "This star is a black hole already".into(),
            ));
        }
        self.dark_since = Some(self.tick);
        self.bodies[0].radius = HOLE_RADIUS;
        self.emit(
            EventKind::Star,
            0,
            "The star falls in on itself and goes dark. Its pull has not changed at all".into(),
        );
        Ok(())
    }
    pub(crate) fn apply_explode(&mut self) -> Result<(), SimError> {
        if !self.config.is_sandbox() {
            return Err(SimError::Locked(
                "Only a star in the sandbox can explode".into(),
            ));
        }
        if self.dark_since.is_some() || self.burst_since.is_some() {
            return Err(SimError::Invalid("This star is dead already".into()));
        }
        self.burst_since = Some(self.tick);
        self.lose(REMNANT);
        self.bodies[0].radius = DWARF_RADIUS;
        let sterilized = !self.life.is_empty();
        self.life.clear();
        self.emit(
            EventKind::Star,
            0,
            format!(
                "The star blows itself apart. Two thirds of its pull is gone with it{}",
                if sterilized {
                    ", and so is all life"
                } else {
                    ""
                }
            ),
        );
        Ok(())
    }
    pub(crate) fn age_star(&mut self) {
        let Some(age) = self.star_age() else {
            return;
        };
        let young = Kind::Star.radius_for(self.bodies[0].mass);
        let giant = REACH * self.config.star_mass;
        self.bodies[0].radius = match age.stage {
            Stage::Giant => young + (giant - young) * age.progress.powi(3),
            Stage::Shedding => giant + (DWARF_RADIUS - giant) * age.progress.sqrt(),
            Stage::Dwarf | Stage::Pulsar => DWARF_RADIUS,
            Stage::Hole => HOLE_RADIUS,
        };
        if matches!(age.stage, Stage::Hole | Stage::Pulsar) {
            return;
        }
        if age.stage == Stage::Shedding && self.tick.is_multiple_of(EVERY) {
            self.lose(KEPT);
        }
        let t = self.tick - self.aging_since.expect("an old star has a birthday");
        if t == SWELL {
            self.emit(
                EventKind::Star,
                0,
                "The star sheds its outer layers. Its pull weakens, and every orbit widens".into(),
            );
        } else if t == SWELL + SHED {
            self.emit(
                EventKind::Star,
                0,
                "Only a white dwarf is left, with a small warm band close around it".into(),
            );
        }
    }
    /// Leaves the star with this share of itself. The rest is gone, with its motion.
    fn lose(&mut self, kept: f64) {
        let before = self.affected_energy(&[0]);
        let star = &mut self.bodies[0];
        let lost = star.mass * (1. - kept);
        let momentum = star.vel.scale(lost);
        let angular = lost * star.pos.cross(star.vel) + star.spin * (1. - kept);
        star.mass -= lost;
        star.spin *= kept;
        star.material = Material {
            rock: star.material.rock * kept,
            ice: star.material.ice * kept,
            gas: star.material.gas * kept,
        };
        self.escaped_mass += lost;
        self.escaped_momentum = self.escaped_momentum.plus(momentum);
        self.escaped_angular_momentum += angular;
        self.escaped_energy += before - self.affected_energy(&[0]);
    }
}
