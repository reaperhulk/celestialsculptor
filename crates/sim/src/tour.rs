//! Grand tours: one small probe leaves home, and must pass close to every world on
//! its list. When to leave matters as much as how fast. Each tour is a contract in its
//! own number range, and the tests fly every one.
use crate::contracts::{Goal, Plan, Resident};
use crate::*;

pub const FIRST: u32 = 4_000_001;
pub const COUNT: u32 = 16;
pub const LAST: u32 = FIRST + COUNT - 1;
/// A probe this close to a world, in AU, sees all it came for.
pub const REACH: f64 = 0.12;
/// How far from home, in AU, a probe lets go.
const PORCH: f64 = 0.02;
/// A probe, in Earth masses, and what a launch costs in matter.
pub const PROBE: f64 = 0.1;
const FARE: f64 = 1.;

struct Level {
    name: &'static str,
    star: f64,
    /// Fastest launch, in circular speeds.
    speed: f64,
    /// Matter to spend, and as little as a good flight needs.
    budget: f64,
    economy: f64,
    /// The year a swift flight ends.
    swift: f64,
    /// Where home begins: distance at this star's scale, and angle.
    home: (f64, f64),
    /// Worlds to see: kind, mass in Earths, distance at this star's scale, and angle.
    stops: &'static [(Kind, f64, f64, f64)],
}
const fn level(
    name: &'static str,
    star: f64,
    speed: f64,
    matter: (f64, f64),
    swift: f64,
    home: (f64, f64),
    stops: &'static [(Kind, f64, f64, f64)],
) -> Level {
    Level {
        name,
        star,
        speed,
        budget: matter.0,
        economy: matter.1,
        swift,
        home,
        stops,
    }
}
use Kind::{Giant, Ice, Rocky};
const LEVELS: [Level; COUNT as usize] = [
    level(
        "First postcard",
        1.,
        1.4,
        (4., 1.),
        3.,
        (1., 0.),
        &[(Rocky, 0.5, 1.6, 1.2)],
    ),
    level(
        "The morning star",
        1.,
        1.4,
        (4., 1.),
        3.,
        (1., 0.),
        &[(Rocky, 0.8, 0.65, 2.)],
    ),
    level(
        "The far shore",
        1.,
        1.4,
        (4., 1.),
        6.,
        (1., 0.),
        &[(Giant, 100., 2.8, 2.)],
    ),
    level(
        "Two for one",
        1.,
        1.4,
        (5., 2.),
        5.,
        (1., 0.),
        &[(Rocky, 0.5, 1.6, 0.8), (Ice, 2., 2.4, 1.6)],
    ),
    level(
        "Inside, outside",
        1.,
        1.4,
        (5., 2.),
        5.,
        (1., 1.),
        &[(Rocky, 0.8, 0.6, 0.), (Rocky, 0.5, 1.6, 3.)],
    ),
    level(
        "Small lamp",
        0.7,
        1.4,
        (5., 2.),
        5.,
        (1., 0.),
        &[(Rocky, 0.5, 1.7, 2.), (Giant, 60., 3., 3.)],
    ),
    level(
        "Borrowed speed",
        1.,
        1.26,
        (6., 3.),
        12.,
        (1., 0.),
        &[(Giant, 1000., 2.2, 2.4), (Ice, 2., 4.6, 4.)],
    ),
    level(
        "Three stamps",
        1.,
        1.4,
        (6., 3.),
        7.,
        (1., 0.),
        &[
            (Rocky, 0.8, 0.65, 4.),
            (Rocky, 0.5, 1.6, 1.),
            (Giant, 60., 2.8, 2.),
        ],
    ),
    level(
        "Blue giant road",
        1.2,
        1.4,
        (6., 3.),
        8.,
        (1., 2.),
        &[(Rocky, 1., 1.5, 0.), (Ice, 3., 2.4, 5.), (Ice, 2., 3.4, 3.)],
    ),
    level(
        "The long way down",
        1.,
        1.4,
        (6., 3.),
        7.,
        (1.8, 0.),
        &[
            (Rocky, 1., 1.1, 1.),
            (Rocky, 0.8, 0.65, 3.),
            (Rocky, 0.3, 0.4, 5.),
        ],
    ),
    level(
        "Relay",
        1.,
        1.28,
        (6., 3.),
        15.,
        (1., 0.),
        &[
            (Giant, 600., 2., 1.),
            (Ice, 2., 3.2, 3.),
            (Ice, 2., 4.8, 2.),
        ],
    ),
    level(
        "Embers",
        0.7,
        1.4,
        (6., 3.),
        8.,
        (1., 0.),
        &[
            (Rocky, 0.5, 0.6, 1.),
            (Rocky, 1., 1.6, 5.),
            (Giant, 100., 2.6, 2.),
        ],
    ),
    level(
        "Four corners",
        1.,
        1.4,
        (7., 4.),
        11.,
        (1., 0.),
        &[
            (Rocky, 0.8, 0.65, 2.),
            (Rocky, 0.5, 1.5, 4.),
            (Giant, 60., 2.4, 1.),
            (Ice, 2., 3.6, 5.),
        ],
    ),
    level(
        "Against the grain",
        1.,
        1.4,
        (7., 4.),
        10.,
        (2.4, 0.),
        &[
            (Rocky, 0.8, 0.7, 2.),
            (Rocky, 1., 1.1, 4.),
            (Rocky, 0.5, 1.6, 1.),
            (Giant, 60., 4., 3.),
        ],
    ),
    level(
        "The heavy post",
        1.,
        1.28,
        (7., 4.),
        15.,
        (1., 0.),
        &[
            (Rocky, 0.5, 1.5, 2.),
            (Giant, 800., 2.3, 0.),
            (Ice, 2., 3.7, 4.),
            (Ice, 2., 5.2, 1.),
        ],
    ),
    level(
        "The grand tour",
        1.,
        1.4,
        (8., 5.),
        15.,
        (1., 0.),
        &[
            (Rocky, 0.8, 0.65, 4.),
            (Rocky, 0.5, 1.5, 1.),
            (Giant, 300., 2.3, 2.),
            (Giant, 90., 3.4, 3.),
            (Ice, 5., 4.8, 4.),
        ],
    ),
];

pub fn is_tour(number: u32) -> bool {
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
        goals: [Some((Goal::Postcard, level.stops.len())), None, None],
        resident: Resident::None,
        threats: [None; rescues::MAX_THREATS],
        hold_years: 0.,
        budget: level.budget,
        economy: level.economy,
        moves: level.economy as usize,
    }
}
/// The year a flight must end for the swift medal.
pub(crate) fn swift(number: u32) -> f64 {
    at(number).swift
}
/// How near a probe came to a world, or would come.
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Approach {
    pub id: u32,
    pub distance: f64,
    /// Years from the start of the look ahead.
    pub years: f64,
    /// Where that world is then, relative to the star.
    pub at: V2,
}
impl World {
    fn tour(&self) -> Option<&'static Level> {
        self.config.contract.filter(|&n| is_tour(n)).map(at)
    }
    pub(crate) fn touring(&self) -> bool {
        self.tour().is_some()
    }
    /// The last id that was here before any probe.
    pub(crate) fn last_stop(&self) -> u32 {
        self.tour().map_or(0, |level| level.stops.len() as u32 + 1)
    }
    pub(crate) fn fastest_launch(&self) -> f64 {
        self.tour()
            .map(|level| level.speed)
            .or_else(|| self.mission().map(|m| m.launch_speed))
            .unwrap_or(missions::LAUNCH_SPEED)
    }
    /// A launch costs the same whatever it weighs, on a tour.
    pub(crate) fn fare(&self, kind: Kind, mass: f64) -> f64 {
        if self.touring() {
            FARE
        } else {
            kind.price(mass)
        }
    }
    /// Probes leave from home and from nowhere else: just outside World 1, wherever
    /// that is by now.
    pub(crate) fn porch(&self) -> Result<Option<(f64, f64)>, SimError> {
        if !self.touring() {
            return Ok(None);
        }
        let home = self
            .bodies
            .iter()
            .find(|b| b.id == 1)
            .ok_or(SimError::Locked(
                "Home is gone, so nothing can leave".into(),
            ))?;
        let out = home.pos.minus(self.bodies[0].pos);
        Ok(Some((out.norm() + PORCH, libm::atan2(out.y, out.x))))
    }
    /// The nearest any probe is to each world still on the list.
    pub(crate) fn approaches(&self) -> impl Iterator<Item = (u32, f64)> + '_ {
        let last = self.last_stop();
        self.bodies
            .iter()
            .filter(move |b| (2..=last).contains(&b.id) && !self.visited.contains(&b.id))
            .filter_map(move |stop| {
                self.bodies
                    .iter()
                    .filter(|b| b.id > last && b.kind != Kind::Dust)
                    .map(|b| b.pos.minus(stop.pos).norm())
                    .min_by(f64::total_cmp)
                    .map(|distance| (stop.id, distance))
            })
    }
    /// Keep the nearest that flight `id` comes to each world not in `seen`.
    pub(crate) fn note_approaches(&self, seen: &[u32], id: u32, into: &mut forecast::Forecast) {
        let last = self.last_stop();
        let Some(probe) = self.bodies.iter().find(|b| b.id == id && id > last) else {
            return;
        };
        for stop in &self.bodies {
            if !(2..=last).contains(&stop.id) || seen.contains(&stop.id) {
                continue;
            }
            let now = Approach {
                id: stop.id,
                distance: probe.pos.minus(stop.pos).norm(),
                years: into.years,
                at: stop.pos.minus(self.bodies[0].pos),
            };
            match into.approaches.iter_mut().find(|a| a.id == stop.id) {
                Some(best) if best.distance > now.distance => *best = now,
                Some(_) => {}
                None => into.approaches.push(now),
            }
        }
    }
    pub(crate) fn collect_postcards(&mut self) {
        if !self.touring() {
            return;
        }
        let seen: Vec<(u32, f64)> = self.approaches().filter(|(_, d)| *d < REACH).collect();
        for (id, _) in seen {
            self.visited.push(id);
            self.emit(
                EventKind::Postcard,
                id,
                format!("The probe passes World {id} and sends a postcard home"),
            );
        }
    }
}
/// Home first, then the worlds to see.
pub(crate) fn populate(world: &mut World, number: u32) {
    let level = at(number);
    let scale = libm::pow(level.star, 1.75);
    world.launch_mass(Kind::Rocky, EARTH, level.home.0 * scale, level.home.1, 1.);
    for &(kind, mass, distance, angle) in level.stops {
        world.launch_mass(kind, mass * EARTH, distance * scale, angle, 1.);
    }
}
pub(crate) fn definition(number: u32) -> contracts::Definition {
    let level = at(number);
    let stops = level.stops.len();
    contracts::Definition {
        name: level.name.into(),
        brief: if stops == 1 {
            "Launch a probe from World 1 and fly it close past World 2. One postcard will do.".into()
        } else {
            format!("Launch a probe from World 1 and fly it close past all {stops} other worlds.")
        },
        hint: if level.speed < 1.3 {
            "The launcher is weak, so borrow speed: pass just behind the giant and it flings the probe outward. Burns can correct the flight."
        } else {
            "Leaving at the right moment is half the flight. Let the system run and watch the forecast, then launch. Burns can correct the flight."
        }
        .into(),
        budget: level.budget,
        hold_years: 0.,
        unlock: if number < LAST {
            format!("Tour {}", number - FIRST + 2)
        } else {
            "The album is full".into()
        },
        launch_speed: level.speed,
    }
}
