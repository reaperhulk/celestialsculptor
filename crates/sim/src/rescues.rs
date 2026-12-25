//! Rescues: a garden is already alive, and something is already falling toward it.
//! Each is a contract in its own number range, so records, medals and replays work
//! the same way. There are a fixed number of them, and the tests win every one.
use crate::contracts::{Goal, Plan, Resident};
use crate::*;

pub const FIRST: u32 = 1_000_001;
pub const COUNT: u32 = 40;
pub const LAST: u32 = FIRST + COUNT - 1;
pub const MAX_THREATS: usize = 4;

/// An intruder, described by how and when it would arrive.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Threat {
    pub kind: Kind,
    pub mass: f64,
    pub years: f64,
    /// Arrival velocity along and out from the garden's orbit, in circular speeds.
    pub(crate) along: f64,
    pub(crate) out: f64,
}
/// Every arrival is bound and keeps clear of the star on the way in.
pub(crate) const ARRIVALS: [(f64, f64); 6] = [
    (-0.6, -0.85),
    (0.62, -0.9),
    (-0.9, -0.55),
    (-0.6, 0.85),
    (0.55, 0.75),
    (-1., -0.2),
];
/// Rolls chosen so that every intruder is a real danger and every rescue can be won.
const SALTS: [u32; COUNT as usize] = [
    5, 5, 5, 5, 6, 5, 7, 5, 5, 6, 5, 7, 5, 5, 5, 5, 5, 5, 6, 5, 6, 5, 5, 8, 7, 8, 10, 6, 6, 5, 5,
    5, 6, 5, 6, 21, 7, 6, 6, 11,
];
pub fn is_rescue(number: u32) -> bool {
    (FIRST..=LAST).contains(&number)
}
pub(crate) fn plan(number: u32) -> Plan {
    let level = (number - FIRST + 1) as usize;
    let mut dice = contracts::Dice::new(number, SALTS[level - 1]);
    let count = match level {
        1..=3 => 1,
        4..=9 => 2,
        10..=21 => 3,
        _ => MAX_THREATS,
    };
    let star_mass = if level < 5 {
        1.
    } else {
        [1., 0.7, 1.4][dice.below(3)]
    };
    let mut threats = [None; MAX_THREATS];
    let mut years = if level < 4 { 1.6 } else { 1.1 };
    let mut last: f64 = 0.;
    for (i, threat) in threats.iter_mut().take(count).enumerate() {
        years += dice.below(8) as f64 * 0.1;
        let (kind, mass) = match dice.below(if level < 3 { 2 } else { 5 }) {
            0 => (Kind::Ice, 0.2),
            1 => (Kind::Rocky, 0.5),
            2 => (Kind::Ice, 2.),
            3 => (Kind::Rocky, 4.),
            // A giant bends every other fall, so it only ever comes last.
            _ if i + 1 == count => (Kind::Giant, 12.),
            _ => (Kind::Rocky, 1.),
        };
        let (along, out) = ARRIVALS[dice.below(ARRIVALS.len())];
        *threat = Some(Threat {
            kind,
            mass,
            years,
            along,
            out,
        });
        last = years;
        years += 0.6;
    }
    Plan {
        number,
        star_mass,
        goals: [Some((Goal::Heirloom, 1)), None, None],
        resident: Resident::Garden,
        threats,
        hold_years: last.ceil() + 3. + (level / 10) as f64,
        budget: count as f64 + if level < 10 { 2. } else { 1. },
        economy: count as f64,
        moves: count,
    }
}
/// Coast around the star alone, for placing an intruder at the start of its fall.
fn coast(mut pos: V2, mut vel: V2, years: f64, mu: f64) -> (V2, V2) {
    let mut left = years;
    while left > 1e-12 {
        let r = pos.norm();
        let h = (0.002 * (r * r * r / mu).sqrt()).min(left);
        let pull = |p: V2| {
            let d = p.norm();
            p.scale(-mu / (d * d * d))
        };
        vel = vel.plus(pull(pos).scale(h / 2.));
        pos = pos.plus(vel.scale(h));
        vel = vel.plus(pull(pos).scale(h / 2.));
        left -= h;
    }
    (pos, vel)
}
impl World {
    /// Put an intruder where it must be now to reach the garden on time.
    pub(crate) fn send_intruder(&mut self, threat: &Threat) {
        let garden = self.bodies[1].clone();
        let star = self.bodies[0].clone();
        let (meet, _) = coast(
            garden.pos.minus(star.pos),
            garden.vel.minus(star.vel),
            threat.years,
            G * (star.mass + garden.mass),
        );
        let r = meet.norm();
        let mu = G * (star.mass + threat.mass * EARTH);
        let up = meet.scale(1. / r);
        let arrival = up
            .scale(threat.out)
            .plus(V2::new(-up.y, up.x).scale(threat.along))
            .scale((mu / r).sqrt());
        let (pos, back) = coast(meet, arrival.scale(-1.), threat.years, mu);
        // Nobody paid for this one.
        let spent = self.spent;
        self.launch_mass(threat.kind, threat.mass * EARTH, 1., 0., 1.);
        self.spent = spent;
        let body = self.bodies.last_mut().expect("just launched");
        body.pos = star.pos.plus(pos);
        body.vel = star.vel.plus(back.scale(-1.));
    }
}
impl Plan {
    pub(crate) fn unleash(&self, world: &mut World) {
        for threat in self.threats.iter().flatten() {
            world.send_intruder(threat);
        }
    }
    pub(crate) fn rescue_definition(&self) -> contracts::Definition {
        let level = self.number - FIRST + 1;
        let threats = self.threats.iter().flatten().count();
        let first = self
            .threats
            .iter()
            .flatten()
            .map(|t| t.years)
            .fold(f64::MAX, f64::min);
        const NAMES: [&str; 20] = [
            "Early warning",
            "Long shadow",
            "Uninvited",
            "Two bells",
            "Crossfire",
            "Bad weather",
            "Glass garden",
            "Close quarters",
            "The hour between",
            "Three keys",
            "Hailstones",
            "No man's sky",
            "Whistling past",
            "The narrow gate",
            "Loaded dice",
            "Night watch",
            "Thin ice",
            "Broken arrows",
            "Hold the line",
            "Falling anvils",
        ];
        let index = (level - 1) as usize;
        let name = if index < NAMES.len() {
            NAMES[index].into()
        } else {
            format!("{} II", NAMES[index - NAMES.len()])
        };
        contracts::Definition {
            name,
            brief: format!(
                "{} falling toward a living world, {} in {first:.1} years. Keep it unharmed and habitable for {} years.",
                if threats == 1 {
                    "An intruder is".into()
                } else {
                    format!("{threats} intruders are")
                },
                if threats == 1 { "due" } else { "the first due" },
                self.hold_years
            ),
            hint: "Select an intruder and burn it off course. Point at a burn to see where it leads. An early burn has years to add up, and World 1 can step aside too.".into(),
            budget: self.budget,
            hold_years: self.hold_years,
            unlock: if self.number < LAST {
                format!("Rescue {}", level + 1)
            } else {
                "The night sky is quiet".into()
            },
            launch_speed: LAUNCH_SPEED,
        }
    }
}
