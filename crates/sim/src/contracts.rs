//! Contracts: an endless ladder of generated challenges, and one for each date.
//! A number fully determines its contract. Every layout comes from a small set of
//! well-separated lanes, and `solution` plays it, so a contract is always winnable.
use crate::*;
use std::f64::consts::TAU;

/// Ladder numbers lie below this; daily contracts are dates written as YYYYMMDD.
pub const LADDER_END: u32 = 100_000;
const DAILY: std::ops::RangeInclusive<u32> = 20_000_101..=99_991_231;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Goal {
    Hot,
    Garden,
    Cold,
    Family,
    /// A calm world or giant circling the star clockwise.
    Reverse,
    /// A bound world on a long, narrow ellipse.
    Comet,
    /// The garden that was already here, still habitable and never struck.
    Heirloom,
    /// A calm world a sixth of a turn from the resident giant, on its orbit.
    Trojan,
    /// A world bound to the companion star.
    Court,
    /// Life on the world that was here first, wherever its orbit goes.
    Lineage,
    /// Worlds a probe has flown past.
    Postcard,
    /// A probe that has left a black hole behind.
    Free,
}
const GOALS: usize = 12;
impl Goal {
    fn label(self) -> &'static str {
        match self {
            Self::Hot => "Calm rock inside 0.7 AU",
            Self::Garden => "Potential gardens",
            Self::Cold => "Calm ice beyond 3 AU",
            Self::Family => "Calm giants with moons",
            Self::Reverse => "Calm clockwise worlds",
            Self::Comet => "Comets (eccentricity over 0.5)",
            Self::Heirloom => "Original garden unharmed",
            Self::Trojan => "Trojans of World 1 (50–70° apart)",
            Self::Court => "Worlds around the second sun",
            Self::Lineage => "Life on World 1",
            Self::Postcard => "Postcards from other worlds",
            Self::Free => "Free of the black hole",
        }
    }
    fn phrase(self, count: usize) -> String {
        match (self, count) {
            (Self::Hot, _) => "a calm rocky world inside 0.7 AU".into(),
            (Self::Garden, 1) => "a potential garden".into(),
            (Self::Garden, n) => format!("{n} potential gardens"),
            (Self::Cold, 1) => "a calm ice world beyond 3 AU".into(),
            (Self::Cold, n) => format!("{n} calm ice worlds beyond 3 AU"),
            (Self::Family, _) => "a calm giant with a moon".into(),
            (Self::Reverse, _) => "a calm world orbiting clockwise".into(),
            (Self::Comet, _) => "a comet on a bound orbit with eccentricity over 0.5".into(),
            (Self::Heirloom, _) => "the original garden unharmed".into(),
            (Self::Trojan, _) => {
                "a calm world on the giant's own orbit, 50–70° ahead or behind".into()
            }
            (Self::Court, _) => "a world circling the second sun".into(),
            (Self::Lineage, _) => "life on World 1".into(),
            (Self::Postcard, n) => format!("{n} postcards"),
            (Self::Free, _) => "the probe out of reach of the hole".into(),
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Resident {
    None,
    /// World 1 is a garden to protect.
    Garden,
    /// World 1 is a distant giant.
    Giant,
    /// A companion star far out: everything else lives close in.
    SecondSun,
    /// A companion star close in: everything else circles the pair.
    TwoSuns,
}
/// Everything a tick needs to know, with nothing allocated.
#[derive(Clone, Copy, Debug)]
pub struct Plan {
    pub number: u32,
    pub star_mass: f64,
    pub goals: [Option<(Goal, usize)>; 3],
    pub resident: Resident,
    pub threats: [Option<rescues::Threat>; rescues::MAX_THREATS],
    pub hold_years: f64,
    pub budget: f64,
    pub economy: f64,
    pub moves: usize,
}
#[derive(Clone, Debug, Serialize)]
pub struct Definition {
    pub name: String,
    pub brief: String,
    pub hint: String,
    pub budget: f64,
    pub hold_years: f64,
    pub unlock: String,
    pub launch_speed: f64,
}
pub fn valid(number: u32) -> bool {
    (1..LADDER_END).contains(&number)
        || rescues::is_rescue(number)
        || watch::is_watch(number)
        || exodus::is_exodus(number)
        || tour::is_tour(number)
        || breakaway::is_breakaway(number)
        || (DAILY.contains(&number)
            && (1..=12).contains(&(number / 100 % 100))
            && (1..=31).contains(&(number % 100)))
}
pub(crate) struct Dice(u32);
impl Dice {
    pub(crate) fn new(number: u32, salt: u32) -> Self {
        let mut h = number.wrapping_mul(0x9e37_79b1) ^ salt.wrapping_mul(0x85eb_ca6b);
        h = (h ^ (h >> 15)).wrapping_mul(0xc2b2_ae35);
        Self((h ^ (h >> 13)).max(1))
    }
    pub(crate) fn below(&mut self, n: usize) -> usize {
        ((rng::xorshift(&mut self.0) * n as f64) as usize).min(n - 1)
    }
}
/// Orbital lanes for one star, spaced so that neighbours leave each other alone.
struct Lanes {
    hot: f64,
    gardens: [f64; 2],
    giant: f64,
    cold: [f64; 2],
}
fn lanes(star_mass: f64) -> Lanes {
    let scale = libm::pow(star_mass, 1.75);
    let (hot, giant, cold) = if star_mass < 0.85 {
        (0.26, 1.7, [3.8, 5.4])
    } else if star_mass > 1.2 {
        (0.5, 4.1, [3.7, 5.7])
    } else {
        (0.45, 2.4, [3.9, 5.6])
    };
    Lanes {
        hot,
        gardens: [scale, 1.38 * scale],
        giant,
        cold,
    }
}
/// Companion stars and Trojans joined later. Earlier numbers keep the contract they
/// always were, so saved runs still mean the same thing.
const WIDER_LADDER: u32 = 12;
const WIDER_DAILY: u32 = 20_270_101;
pub fn plan(number: u32) -> Plan {
    if watch::is_watch(number) {
        return watch::plan(number);
    }
    if exodus::is_exodus(number) {
        return exodus::plan(number);
    }
    if tour::is_tour(number) {
        return tour::plan(number);
    }
    if breakaway::is_breakaway(number) {
        return breakaway::plan(number);
    }
    if rescues::is_rescue(number) {
        return rescues::plan(number);
    }
    let mut dice = Dice::new(number, 1);
    let daily = number >= LADDER_END;
    let level = if daily {
        9 + dice.below(8)
    } else {
        number as usize
    };
    let star_mass = if level < 3 {
        1.
    } else {
        [1., 0.7, 1.4][dice.below(3)]
    };
    let wider = if daily {
        number >= WIDER_DAILY
    } else {
        number >= WIDER_LADDER
    };
    let resident = if level < 4 {
        Resident::None
    } else if wider {
        [
            Resident::None,
            Resident::Garden,
            Resident::Giant,
            Resident::SecondSun,
            Resident::TwoSuns,
        ][dice.below(5)]
    } else {
        [Resident::None, Resident::Garden, Resident::Giant][dice.below(3)]
    };
    let wanted = match level {
        1..=2 => 1,
        3..=7 => 2,
        _ => 3,
    };
    let mut goals = [None; 3];
    let mut used = 0;
    if resident == Resident::Garden {
        goals[0] = Some((Goal::Heirloom, 1));
        used = 1;
    }
    let has =
        |goals: &[Option<(Goal, usize)>; 3], goal| goals.iter().flatten().any(|(g, _)| *g == goal);
    while used < wanted {
        let goal = [
            Goal::Hot,
            Goal::Garden,
            Goal::Cold,
            Goal::Family,
            Goal::Reverse,
            Goal::Comet,
            Goal::Trojan,
            Goal::Court,
        ][dice.below(if wider { 8 } else { 6 })];
        let (far, close) = (
            resident == Resident::SecondSun,
            resident == Resident::TwoSuns,
        );
        let giants = resident == Resident::Giant || has(&goals, Goal::Family);
        let fits = !has(&goals, goal)
            && match goal {
                // The heirloom already fills the band; a distant giant fills the ice lanes.
                Goal::Garden => resident != Resident::Garden,
                Goal::Cold => resident != Resident::Giant && !far,
                // Two suns fling comets away, and a far one leaves no room for giants.
                Goal::Comet => level >= 4 && !giants && !far && !close,
                Goal::Family => !has(&goals, Goal::Comet) && !far,
                Goal::Hot => !close,
                Goal::Trojan => resident == Resident::Giant,
                Goal::Court => far,
                // Reversal is a twist on a world the contract already needs.
                Goal::Reverse => {
                    level >= 3
                        && (has(&goals, Goal::Hot)
                            || has(&goals, Goal::Cold)
                            || has(&goals, Goal::Garden))
                }
                Goal::Heirloom | Goal::Lineage | Goal::Postcard | Goal::Free => false,
            };
        if !fits {
            continue;
        }
        let pair = level >= 2 && dice.below(3) > 0;
        // Beside a massive star a giant takes the inner ice lane.
        let crowded = star_mass > 1.2;
        let count = match goal {
            // Two suns stir the band too much to share it.
            Goal::Garden if pair && !close => 2,
            Goal::Cold if pair && !crowded => 2,
            _ => 1,
        };
        goals[used] = Some((goal, count));
        used += 1;
    }
    let mut plan = Plan {
        number,
        star_mass,
        goals,
        resident,
        threats: [None; rescues::MAX_THREATS],
        hold_years: (4 + level.min(16) + dice.below(3)) as f64,
        budget: 0.,
        economy: 0.,
        moves: 0,
    };
    let solution = plan.launches();
    let cost: f64 = solution.iter().flatten().map(|l| l.mass).sum();
    plan.moves = solution.iter().flatten().count();
    let slack = if level < 5 { 2. } else { 1.4 };
    plan.budget = (cost * slack).ceil().max(2.);
    plan.economy = (cost * 0.55 * 100.).ceil() / 100.;
    plan
}
#[derive(Clone, Copy, Debug)]
struct Launch {
    kind: Kind,
    mass: f64,
    radius: f64,
    speed: f64,
    /// Set for moons: the host's body id, with `radius` as a fraction of its Hill radius.
    host: Option<u32>,
    /// Where on its orbit, when that matters.
    angle: Option<f64>,
}
/// Where the resident giant starts, in AU and radians.
const GIANT: (f64, f64) = (5.4, 2.5);
impl Plan {
    fn wants(&self, goal: Goal) -> usize {
        self.goals
            .iter()
            .flatten()
            .find(|(g, _)| *g == goal)
            .map_or(0, |(_, n)| *n)
    }
    /// One arrangement that satisfies every goal.
    fn launches(&self) -> [Option<Launch>; 8] {
        let lanes = lanes(self.star_mass);
        let mut out = [None; 8];
        let mut n = 0;
        let mut next_id = 1 + u32::from(self.resident != Resident::None);
        let mut add = |kind, mass, radius, speed, host| {
            out[n] = Some(Launch {
                kind,
                mass,
                radius,
                speed,
                host,
                angle: None,
            });
            n += 1;
            next_id += 1;
            next_id - 1
        };
        // The first suitable world carries the clockwise twist.
        let mut twist = if self.wants(Goal::Reverse) > 0 {
            -1.
        } else {
            1.
        };
        for i in 0..self.wants(Goal::Cold) {
            // A family giant shares the outer system of a massive star.
            let lane = if self.star_mass > 1.2 && self.wants(Goal::Family) > 0 {
                1
            } else {
                i
            };
            add(Kind::Ice, 1., lanes.cold[lane], twist, None);
            twist = 1.;
        }
        for _ in 0..self.wants(Goal::Hot) {
            add(Kind::Rocky, 1., lanes.hot, twist, None);
            twist = 1.;
        }
        let gardens = self.wants(Goal::Garden);
        for i in 0..gardens {
            let radius = if gardens == 1 {
                1.15 * lanes.gardens[0]
            } else {
                lanes.gardens[i]
            };
            add(Kind::Rocky, 1., radius, twist, None);
            twist = 1.;
        }
        if self.wants(Goal::Comet) > 0 {
            add(Kind::Ice, 0.5, 2.4 * libm::sqrt(self.star_mass), 0.6, None);
        }
        if self.wants(Goal::Family) > 0 {
            let host = if self.resident == Resident::Giant {
                1
            } else {
                add(Kind::Giant, 60., lanes.giant, 1., None)
            };
            add(Kind::Rocky, 0.01, 0.3, 1., Some(host));
        }
        if self.wants(Goal::Court) > 0 {
            add(Kind::Rocky, 0.5, 0.2, 1., Some(1));
        }
        if self.wants(Goal::Trojan) > 0 {
            add(Kind::Rocky, 0.5, GIANT.0, 1., None);
            out[n - 1].as_mut().expect("just added").angle = Some(GIANT.1 + TAU / 6.);
        }
        out
    }
    pub fn definition(&self) -> Definition {
        if rescues::is_rescue(self.number) {
            return self.rescue_definition();
        }
        if exodus::is_exodus(self.number) {
            return exodus::definition(self.number);
        }
        if tour::is_tour(self.number) {
            return tour::definition(self.number);
        }
        if breakaway::is_breakaway(self.number) {
            return breakaway::definition(self.number);
        }
        if watch::is_watch(self.number) {
            return watch::definition(self.number);
        }
        let mut dice = Dice::new(self.number, 2);
        const FIRST: [&str; 16] = [
            "Amber",
            "Quiet",
            "Silver",
            "Restless",
            "Hidden",
            "Crimson",
            "Patient",
            "Winter",
            "Gilded",
            "Wandering",
            "Distant",
            "Velvet",
            "Copper",
            "Sleeping",
            "Emerald",
            "Lonely",
        ];
        const SECOND: [&str; 16] = [
            "Lantern",
            "Orchard",
            "Cathedral",
            "Archipelago",
            "Clock",
            "Harbour",
            "Choir",
            "Garden",
            "Compass",
            "Procession",
            "Observatory",
            "Causeway",
            "Embassy",
            "Carousel",
            "Hearth",
            "Sonata",
        ];
        let name = format!("The {} {}", FIRST[dice.below(16)], SECOND[dice.below(16)]);
        let wants: Vec<String> = self
            .goals
            .iter()
            .flatten()
            .map(|(goal, count)| goal.phrase(*count))
            .collect();
        let list = match wants.as_slice() {
            [one] => one.clone(),
            [rest @ .., last] => format!("{} and {last}", rest.join(", ")),
            [] => String::new(),
        };
        let star = if self.star_mass < 0.85 {
            "The amber dwarf's green band lies close in. "
        } else if self.star_mass > 1.2 {
            "The blue-white star pushes the green band outward. "
        } else {
            ""
        };
        let resident = match self.resident {
            Resident::None => "",
            Resident::Garden => "World 1 is already a garden: disturb it as little as you can. ",
            Resident::Giant => "World 1, a distant giant, is already here and can host moons. ",
            Resident::SecondSun => {
                "World 1 is a red dwarf far out. Its pull stirs anything beyond about 2 AU. "
            }
            Resident::TwoSuns => {
                "World 1 is a red dwarf that hugs the star. Launches are timed for both together. "
            }
        };
        let advice = if self.wants(Goal::Trojan) > 0 {
            "Match the giant's 5.4 AU. It starts at 143°, so begin at 83° or 203°."
        } else if self.wants(Goal::Court) > 0 {
            "Select the second sun, then open Create a moon."
        } else if self.wants(Goal::Comet) > 0 {
            "Launch a comet from its far point, well below circular speed."
        } else if self.wants(Goal::Reverse) > 0 {
            "One world can answer two requests. Set its direction under Mass & launch angle."
        } else if self.wants(Goal::Family) > 0 {
            "Place the giant first, select it, then open Create a moon."
        } else {
            "Give every world its own lane and check both ends of each orbit."
        };
        Definition {
            name,
            brief: format!(
                "{} {list}{} for {} years.",
                match self.resident {
                    Resident::SecondSun => "Beside a second sun, keep",
                    Resident::TwoSuns => "Around two suns, keep",
                    _ => "Keep",
                },
                if self.goals.iter().flatten().map(|(_, n)| n).sum::<usize>() > 1 {
                    " together"
                } else {
                    ""
                },
                self.hold_years
            ),
            hint: format!("{star}{resident}{advice}"),
            budget: self.budget,
            hold_years: self.hold_years,
            unlock: if self.number < LADDER_END {
                format!("Contract {}", self.number + 1)
            } else {
                "A new contract arrives tomorrow".into()
            },
            launch_speed: LAUNCH_SPEED,
        }
    }
    pub(crate) fn populate(&self, world: &mut World) {
        match self.resident {
            Resident::None => {}
            Resident::Garden => world.launch_mass(
                Kind::Rocky,
                EARTH,
                1.15 * lanes(self.star_mass).gardens[0],
                1.,
                1.,
            ),
            Resident::Giant => world.launch_mass(Kind::Giant, 200. * EARTH, GIANT.0, GIANT.1, 1.),
            Resident::SecondSun => world.launch_mass(Kind::Dwarf, 30_000. * EARTH, 6., 2.5, 1.),
            Resident::TwoSuns => world.launch_mass(
                Kind::Dwarf,
                60_000. * EARTH,
                0.25 * lanes(self.star_mass).gardens[0],
                2.5,
                1.,
            ),
        }
        if self.resident == Resident::Garden {
            // A rescue has cities to save; other residents are still forests.
            let rescue = self.threats[0].is_some()
                || watch::is_watch(self.number)
                || exodus::is_exodus(self.number);
            world.settle(1, if rescue { 45 } else { 18 });
        }
        if self.threats[0].is_some() {
            self.unleash(world);
        }
        world.call_intruder();
        if exodus::is_exodus(self.number) {
            exodus::populate(world, self.number);
        }
        if tour::is_tour(self.number) {
            tour::populate(world, self.number);
        }
        if breakaway::is_breakaway(self.number) {
            breakaway::populate(world, self.number);
        }
    }
    pub(crate) fn objectives(&self, world: &World) -> [Option<Objective>; 3] {
        let star = &world.bodies[0];
        let zone = world.zone();
        let companions = world.companions();
        let mut counts = [0; GOALS];
        for body in world.bodies.iter().skip(1) {
            if world.moon_orbit(body).is_some() {
                let sun = companions.iter().any(|c| Some(c.id) == body.parent);
                counts[Goal::Court as usize] += usize::from(sun && body.kind != Kind::Dust);
                continue;
            }
            let orbit = world.orbit_among(body, &companions, zone);
            let spin = world.turn(body, &companions);
            let solid = matches!(body.kind, Kind::Rocky | Kind::Ice);
            let mut tally = |goal: Goal, met: bool| counts[goal as usize] += usize::from(met);
            tally(
                Goal::Hot,
                orbit.calm && body.kind == Kind::Rocky && orbit.apoapsis < 0.7,
            );
            tally(Goal::Garden, orbit.habitable);
            tally(
                Goal::Cold,
                orbit.calm && body.kind == Kind::Ice && orbit.periapsis > 3.,
            );
            tally(
                Goal::Family,
                orbit.calm
                    && body.kind == Kind::Giant
                    && world
                        .bodies
                        .iter()
                        .any(|m| m.parent == Some(body.id) && world.moon_orbit(m).is_some()),
            );
            tally(
                Goal::Reverse,
                orbit.calm && spin < 0. && (solid || body.kind == Kind::Giant),
            );
            tally(
                Goal::Comet,
                solid && orbit.bound && orbit.eccentricity > 0.5 && orbit.apoapsis < 7.9,
            );
            tally(
                Goal::Trojan,
                self.resident == Resident::Giant
                    && orbit.calm
                    && solid
                    && world
                        .bodies
                        .iter()
                        .any(|g| g.id == 1 && beside(g, body, star)),
            );
            tally(
                Goal::Heirloom,
                self.resident == Resident::Garden
                    && body.id == 1
                    && body.mergers == 0
                    && orbit.habitable,
            );
        }
        counts[Goal::Lineage as usize] =
            usize::from(world.life.iter().any(|l| l.id == 1 && l.stage() > 0));
        counts[Goal::Postcard as usize] = world.visited.len();
        counts[Goal::Free as usize] = usize::from(self.wants(Goal::Free) > 0 && world.is_free());
        self.goals.map(|goal| {
            goal.map(|(goal, target)| Objective {
                label: goal.label(),
                current: counts[goal as usize],
                target,
            })
        })
    }
    /// Commands that win from a fresh start, with every mass multiplied by `scale`.
    pub fn solution(&self, world: &World, scale: f64) -> Vec<Command> {
        let mut hosts: Vec<(u32, f64, f64)> = world
            .bodies
            .iter()
            .skip(1)
            .map(|b| {
                (
                    b.id,
                    b.mass / EARTH,
                    b.pos.minus(world.bodies[0].pos).norm(),
                )
            })
            .collect();
        self.launches()
            .iter()
            .flatten()
            .enumerate()
            .map(|(i, l)| {
                let angle = l.angle.unwrap_or((0.4 + i as f64 * 2.399_963) % TAU);
                let mass = l.mass * scale;
                if let Some(host) = l.host {
                    let (_, host_mass, orbit) = hosts[host as usize - 1];
                    let hill = orbit * libm::cbrt(host_mass * EARTH / (3. * self.star_mass));
                    return Command::LaunchMoon {
                        parent: host,
                        kind: l.kind,
                        mass,
                        distance: l.radius * hill,
                        angle,
                        speed: 1.,
                    };
                }
                hosts.push((hosts.len() as u32 + 1, mass, l.radius));
                Command::LaunchMass {
                    kind: l.kind,
                    mass,
                    radius: l.radius,
                    angle,
                    speed: l.speed,
                }
            })
            .collect()
    }
}
/// Whether `body` keeps the giant's distance within 5%, 50–70° away from it.
fn beside(giant: &Body, body: &Body, star: &Body) -> bool {
    let (a, b) = (giant.pos.minus(star.pos), body.pos.minus(star.pos));
    let cosine = (a.x * b.x + a.y * b.y) / (a.norm() * b.norm());
    (0.95..=1.05).contains(&(b.norm() / a.norm()))
        && (libm::cos(70_f64.to_radians())..=libm::cos(50_f64.to_radians())).contains(&cosine)
}
impl Config {
    /// Free exploration: neither a campaign challenge nor a contract.
    pub fn is_sandbox(&self) -> bool {
        self.mission.is_none() && self.contract.is_none()
    }
}
impl World {
    pub fn contract(&self) -> Option<Plan> {
        self.config.contract.map(plan)
    }
}
