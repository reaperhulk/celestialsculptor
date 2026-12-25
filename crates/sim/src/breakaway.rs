//! Breakaway: a probe is caught on a long orbit around a black hole. It has a few burns
//! to get out for good. A burn adds the same push anywhere, but far more energy where
//! the probe is already fast, so nearly every way out leads down past the hole first.
//! Each is a contract in its own number range, and the tests win every one.
use crate::contracts::{Goal, Plan, Resident};
use crate::*;

pub const FIRST: u32 = 5_000_001;
pub const COUNT: u32 = 12;
pub const LAST: u32 = FIRST + COUNT - 1;
/// How far out a probe on an open path counts as free, in AU.
pub const CLEAR: f64 = 5.;
/// The probe weighs as little as those on a grand tour.
const PROBE: f64 = 0.1;

struct Level {
    name: &'static str,
    star: f64,
    /// The farthest and nearest points of its orbit in AU, and where it starts, far out.
    orbit: (f64, f64, f64),
    /// Burns to spend, and as few as have been seen to win.
    burns: f64,
    fewest: usize,
    /// The year to be free by for the swift medal.
    swift: f64,
    /// Other worlds around the hole: mass in Earths, distance and angle.
    others: &'static [(Kind, f64, f64, f64)],
}
use Kind::{Giant, Rocky};
const LEVELS: [Level; COUNT as usize] = [
    level("The long fall", 1., (3., 0.2, 0.6), 3., 1, 2.5, &[]),
    level("Two chances", 1., (2.4, 0.5, 2.), 4., 2, 3., &[]),
    level("Heavier", 1.4, (2.6, 0.4, 4.), 3., 1, 2.5, &[]),
    level("Shallow water", 1., (2., 0.75, 5.), 4., 3, 3., &[]),
    level(
        "A giant at the gate",
        1.,
        (2.85, 0.5, 3.75),
        3.,
        1,
        4.5,
        &[(Giant, 600., 2.25, 5.35)],
    ),
    level(
        "The narrow door",
        1.4,
        (3., 0.12, 3.),
        1.,
        1,
        2.5,
        &[(Rocky, 5., 0.6, 1.)],
    ),
    level(
        "Hand over hand",
        1.,
        (2.95, 0.45, 6.05),
        2.,
        1,
        3.,
        &[(Giant, 400., 1.9, 5.1)],
    ),
    level(
        "Between two giants",
        1.4,
        (2.65, 0.5, 5.35),
        2.,
        1,
        3.,
        &[(Giant, 600., 1.9, 4.5), (Giant, 300., 3.25, 2.75)],
    ),
    level("Nearly round", 1., (1.5, 1.1, 1.), 5., 4, 4., &[]),
    level(
        "The other tide",
        1.,
        (2.45, 0.75, 0.6),
        2.,
        1,
        4.5,
        &[(Giant, 900., 1.95, 1.7)],
    ),
    level(
        "One spark",
        1.4,
        (3., 0.45, 2.85),
        1.,
        1,
        2.5,
        &[(Giant, 600., 2.4, 3.55)],
    ),
    level(
        "Past every door",
        1.4,
        (3., 0.45, 1.4),
        1.,
        1,
        2.5,
        &[(Giant, 400., 2.35, 1.75), (Giant, 300., 1.3, 1.85)],
    ),
];
const fn level(
    name: &'static str,
    star: f64,
    orbit: (f64, f64, f64),
    burns: f64,
    fewest: usize,
    swift: f64,
    others: &'static [(Kind, f64, f64, f64)],
) -> Level {
    Level {
        name,
        star,
        orbit,
        burns,
        fewest,
        swift,
        others,
    }
}
pub fn is_breakaway(number: u32) -> bool {
    (FIRST..=LAST).contains(&number)
}
fn at(number: u32) -> &'static Level {
    &LEVELS[(number - FIRST) as usize]
}
pub(crate) fn plan(number: u32) -> Plan {
    let level = at(number);
    Plan {
        number,
        star_mass: level.star,
        goals: [Some((Goal::Free, 1)), None, None],
        resident: Resident::None,
        threats: [None; rescues::MAX_THREATS],
        hold_years: 0.,
        budget: level.burns,
        economy: level.fewest as f64,
        moves: level.fewest,
    }
}
pub(crate) fn swift(number: u32) -> f64 {
    at(number).swift
}
impl World {
    pub(crate) fn breaking_away(&self) -> bool {
        self.config.contract.is_some_and(is_breakaway)
    }
    /// Whether the probe is on its way out and will not be back.
    pub(crate) fn is_free(&self) -> bool {
        self.bodies.iter().any(|b| {
            b.id == 1 && b.pos.minus(self.bodies[0].pos).norm() > CLEAR && !self.orbit(b).bound
        })
    }
}
/// The probe first, then the worlds around the hole.
pub(crate) fn populate(world: &mut World, number: u32) {
    let level = at(number);
    let (far, near, angle) = level.orbit;
    // Circular speed at the far point, times this, makes an orbit that dips to the near one.
    let speed = (2. * near / (far + near)).sqrt();
    world.launch_mass(Kind::Ice, PROBE * EARTH, far, angle, speed);
    for &(kind, mass, distance, angle) in level.others {
        world.launch_mass(kind, mass * EARTH, distance, angle, 1.);
    }
    world.dark_since = Some(0);
    world.bodies[0].radius = aging::HOLE_RADIUS;
}
pub(crate) fn definition(number: u32) -> contracts::Definition {
    let level = at(number);
    contracts::Definition {
        name: level.name.into(),
        brief: format!(
            "The probe is caught by a black hole. Get it out for good, past {CLEAR:.0} AU, with {}.",
            if level.burns < 2. {
                "a single burn".into()
            } else {
                format!("at most {:.0} burns", level.burns)
            }
        ),
        hint: if level.others.iter().any(|o| o.0 == Giant) {
            "A burn does the most where the probe is fastest, at the lowest point of its orbit. A giant can add the rest: pass close behind it and it pulls the probe along."
        } else {
            "A burn does the most where the probe is fastest. Wait for the lowest point of the orbit, slow time down, and boost there."
        }
        .into(),
        budget: level.burns,
        hold_years: 0.,
        unlock: if number < LAST {
            format!("Breakaway {}", number - FIRST + 2)
        } else {
            "Nothing holds you now".into()
        },
        launch_speed: LAUNCH_SPEED,
    }
}
