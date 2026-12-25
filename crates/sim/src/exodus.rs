//! Exodus: the star of a living world is dying. As it swells, the green band moves
//! out; keep the world's climate alive with burns until its ships can leave. Each is
//! a contract in its own number range, and the tests win every one.
use crate::contracts::{Goal, Plan, Resident};
use crate::*;

pub const FIRST: u32 = 3_000_001;
pub const COUNT: u32 = 12;
pub const LAST: u32 = FIRST + COUNT - 1;

struct Level {
    name: &'static str,
    star: f64,
    /// Burns to spend, and as few as have been seen to win.
    burns: f64,
    fewest: usize,
    /// Worlds in the way: mass in Earths, distance at this star's scale, and angle.
    others: &'static [(Kind, f64, f64, f64)],
}
const LEVELS: [Level; COUNT as usize] = [
    level("The long goodbye", 1., 10., 6, &[]),
    level("A smaller lantern", 0.7, 10., 6, &[]),
    level("Room to run", 1.2, 10., 6, &[(Kind::Ice, 2., 4.2, 0.5)]),
    level("The crossing", 1., 9., 6, &[(Kind::Giant, 60., 2.1, 3.)]),
    level("Ember light", 0.7, 9., 6, &[(Kind::Giant, 60., 2.4, 5.)]),
    level(
        "Two fences",
        1.,
        9.,
        6,
        &[(Kind::Rocky, 5., 1.7, 4.), (Kind::Giant, 40., 3., 1.)],
    ),
    level("Past the giant", 1., 9., 7, &[(Kind::Giant, 200., 2.6, 2.)]),
    level(
        "Narrow water",
        0.7,
        9.,
        6,
        &[(Kind::Rocky, 5., 1.8, 0.5), (Kind::Giant, 80., 3.2, 3.5)],
    ),
    level(
        "Against the tide",
        1.2,
        8.,
        6,
        &[(Kind::Giant, 60., 2., 4.5), (Kind::Ice, 5., 3.1, 1.5)],
    ),
    level(
        "The old road",
        1.,
        8.,
        6,
        &[
            (Kind::Rocky, 5., 1.6, 5.),
            (Kind::Giant, 60., 2.4, 2.5),
            (Kind::Ice, 5., 3.6, 0.),
        ],
    ),
    level(
        "Heavy traffic",
        0.7,
        8.,
        7,
        &[(Kind::Giant, 200., 2.2, 0.), (Kind::Giant, 100., 4., 3.)],
    ),
    level(
        "The last ships",
        1.,
        8.,
        6,
        &[(Kind::Giant, 300., 2.8, 5.5), (Kind::Rocky, 8., 1.7, 2.)],
    ),
];
const fn level(
    name: &'static str,
    star: f64,
    burns: f64,
    fewest: usize,
    others: &'static [(Kind, f64, f64, f64)],
) -> Level {
    Level {
        name,
        star,
        burns,
        fewest,
        others,
    }
}
pub fn is_exodus(number: u32) -> bool {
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
        goals: [Some((Goal::Lineage, 1)), None, None],
        resident: Resident::Garden,
        threats: [None; rescues::MAX_THREATS],
        hold_years: 20.,
        budget: level.burns,
        economy: (level.fewest + 1) as f64,
        moves: level.fewest,
    }
}
impl World {
    /// Whether this run carries a world away from a dying star.
    pub(crate) fn leaving(&self) -> bool {
        self.config.contract.is_some_and(is_exodus)
    }
}
/// Starts the last days, and puts the other worlds in the way.
pub(crate) fn populate(world: &mut World, number: u32) {
    let level = at(number);
    let scale = libm::pow(level.star, 1.75);
    for &(kind, mass, distance, angle) in level.others {
        world.launch_mass(kind, mass * EARTH, distance * scale, angle, 1.);
    }
    world.aging_since = Some(0);
}
pub(crate) fn definition(number: u32) -> contracts::Definition {
    let level = at(number);
    contracts::Definition {
        name: level.name.into(),
        brief: format!(
            "The star is dying, and its green band is moving out. Carry the cities of World 1 along with it for 20 years, until their ships can leave.{}",
            match level.others.len() {
                0 => String::new(),
                1 => " Another world is in the way.".into(),
                n => format!(" {n} other worlds are in the way."),
            }
        ),
        hint: "Boost to raise the far side of the orbit, then boost again half a lap later to raise the near side. A few years outside the band cost life, but not all of it.".into(),
        budget: level.burns,
        hold_years: 20.,
        unlock: if number < LAST {
            format!("Exodus {}", number - FIRST + 2)
        } else {
            "The ships are out among the stars".into()
        },
        launch_speed: LAUNCH_SPEED,
    }
}
