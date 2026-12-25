//! The sixteen-challenge campaign: definitions, unlock rules, budgets and the
//! objective evaluation that decides when a challenge is complete.
use crate::*;

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Mission {
    pub name: &'static str,
    pub brief: &'static str,
    pub hint: &'static str,
    pub budget: f64,
    pub hold_years: f64,
    pub unlock: &'static str,
    /// Largest launch speed, as a fraction of circular speed.
    pub launch_speed: f64,
}
/// Launch speed limit outside challenges that set a lower one.
pub const LAUNCH_SPEED: f64 = 2.2;

/// The first three lessons introduce orbits; the next five form a physical
/// formation chapter. The final challenges combine the unlocked mechanics.
pub const MISSIONS: [Mission; 16] = [
    Mission {
        name: "First light",
        brief: "Keep a planet in a calm orbit for 2 years.",
        hint: concat!(
            "Orbital speed balances the star's pull. Start near circular speed and observe ",
            "the blue orbit outline.",
        ),
        budget: 8.0,
        hold_years: 2.0,
        unlock: "Ice worlds",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "A place for life",
        brief: "Keep a world entirely inside the habitable band for 3 years.",
        hint: concat!(
            "Both the closest and farthest point must fit. Adjust speed as well as ",
            "distance.",
        ),
        budget: 12.0,
        hold_years: 3.0,
        unlock: "Stellar mass control",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "A powerful neighbor",
        brief: "Keep 3 small worlds calm for 8 years beside the existing giant.",
        hint: concat!(
            "The giant bends nearby paths. Compare its pull in the inspector and leave room ",
            "around its whole orbit.",
        ),
        budget: 10.0,
        hold_years: 8.0,
        unlock: "Formation chapter",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "From dust to worlds",
        brief: concat!(
            "Form 2 calm planets from debris and keep them for 4 years. Only debris can be ",
            "placed.",
        ),
        hint: concat!(
            "A narrow disk makes encounters likely. Too much speed disorder can destroy the ",
            "calm orbits you need.",
        ),
        budget: 8.0,
        hold_years: 4.0,
        unlock: "Garden formation",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "A garden from dust",
        brief: concat!(
            "Form a calm debris-born world while preserving the original garden for 6 ",
            "years.",
        ),
        hint: concat!(
            "The original garden is World 1. Form another world without swallowing or ",
            "disturbing it.",
        ),
        budget: 8.0,
        hold_years: 6.0,
        unlock: "Giant sculpting",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "The giant's nursery",
        brief: concat!(
            "Form 2 calm worlds from debris inside the giant's orbit; keep them for 8 ",
            "years.",
        ),
        hint: concat!(
            "The outer giant perturbs the nursery. Disk width and disorder decide which ",
            "fragments collide and which survive.",
        ),
        budget: 10.0,
        hold_years: 8.0,
        unlock: "Gravity assists",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Borrowed momentum",
        brief: concat!(
            "Use the giant to eject a world that began on a bound orbit. Launches are ",
            "capped at 135%; burns are disabled.",
        ),
        hint: concat!(
            "A close flyby can borrow the giant's orbital momentum. Launch just inside its ",
            "orbit, trailing it, and compare nearby starting angles.",
        ),
        budget: 8.0,
        hold_years: 0.0,
        unlock: "Moon creation",
        launch_speed: 1.35,
    },
    Mission {
        name: "A family of moons",
        brief: "Keep 2 moons bound to the existing giant for 10 years.",
        hint: concat!(
            "Select World 1 and create moons. Space their orbits apart; compare prograde ",
            "and retrograde motion.",
        ),
        budget: 2.0,
        hold_years: 10.0,
        unlock: "Resonance observatory",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Celestial clockwork",
        brief: "Observe a bounded resonant angle between two worlds, then hold it for 3 years.",
        hint: concat!(
            "Try two massive worlds with periods near 2:1. A near ratio alone is ",
            "insufficient: the resonant angle must swing back and forth across many orbits.",
        ),
        budget: 800.0,
        hold_years: 3.0,
        unlock: "System synthesis",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "A system of your own",
        brief: concat!(
            "Keep 2 debris-born calm worlds, a potential garden, and a bound moon together ",
            "for 10 years.",
        ),
        hint: concat!(
            "Combine what you learned: accretion, orbital spacing, a gentle garden and a ",
            "protected satellite orbit.",
        ),
        budget: 500.0,
        hold_years: 10.0,
        unlock: "Master sculptor",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Twin gardens",
        brief: "Keep two potential gardens inside the green band for 6 years.",
        hint: "Give each garden its own circular lane. Check both ends of each orbit.",
        budget: 6.0,
        hold_years: 6.,
        unlock: "Fire and frost",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Fire and frost",
        brief: "Keep a calm rocky world inside 0.7 AU and two calm ice worlds beyond 3 AU for 8 years.",
        hint: "The entire orbit must stay on its side of the boundary. Keep the ice worlds apart.",
        budget: 12.0,
        hold_years: 8.,
        unlock: "Trojan lantern",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Trojan lantern",
        brief: "Fly beside the existing giant at 3 AU. Stay 50–70° ahead or behind and within 5% of its distance for 12 years.",
        hint: "Pause before launching. Match the giant’s orbital speed and adjust the starting angle.",
        budget: 5.0,
        hold_years: 12.,
        unlock: "Against the tide",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Against the tide",
        brief: "Keep one clockwise moon and one counterclockwise moon around the existing giant for 14 years.",
        hint: "Select World 1 and reverse the direction of just one moon. Separate their paths.",
        budget: 2.0,
        hold_years: 14.,
        unlock: "Two households",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "Two households",
        brief: "Give two different calm giants a moon each for 16 years.",
        hint: "Use lighter giants on well-separated circular paths. Select each host before creating its moon.",
        budget: 700.0,
        hold_years: 16.,
        unlock: "The grand orrery",
        launch_speed: LAUNCH_SPEED,
    },
    Mission {
        name: "The grand orrery",
        brief: "Keep two gardens, two distant ice worlds beyond 3 AU and a moon around a calm giant together for 20 years.",
        hint: "Reserve the middle lane for a light giant and place its moon close. Keep ice orbits entirely beyond 3 AU.",
        budget: 500.0,
        hold_years: 20.,
        unlock: "Keeper of the cosmos",
        launch_speed: LAUNCH_SPEED,
    },
];

impl World {
    pub fn max_bodies(&self) -> usize {
        if self.config.is_sandbox() {
            MAX_BODIES
        } else {
            MISSION_MAX_BODIES
        }
    }
    pub fn budget(&self) -> f64 {
        match self.contract() {
            Some(plan) if watch::is_watch(plan.number) => watch::budget(self.tick),
            Some(plan) => plan.budget,
            None => self.mission().map_or(10_000.0, |m| m.budget),
        }
    }
    pub fn mission(&self) -> Option<Mission> {
        self.config.mission.map(|m| MISSIONS[m])
    }
    /// Years the conditions must hold, for a challenge or a contract.
    pub fn hold_years(&self) -> Option<f64> {
        self.contract()
            .map(|plan| plan.hold_years)
            .or_else(|| self.mission().map(|m| m.hold_years))
    }
    pub fn allowed(&self, kind: Kind) -> bool {
        if self.touring() {
            return kind == Kind::Ice;
        }
        if self.breaking_away() {
            return false;
        }
        match self.config.mission {
            Some(3..=5) => kind == Kind::Dust,
            Some(6) => matches!(kind, Kind::Rocky | Kind::Ice),
            Some(7 | 13) => false,
            None if self.config.contract.is_none() => kind != Kind::Star,
            Some(8 | 9 | 14 | 15) | None => !matches!(kind, Kind::Star | Kind::Dwarf),
            Some(m) => kind == Kind::Rocky || (m >= 1 && kind == Kind::Ice),
        }
    }
    pub fn status(&self) -> Status {
        let zone = self.zone();
        let mut hot = 0;
        let mut cold = 0;
        let mut directions = [0; 2];
        let mut families = std::collections::BTreeSet::new();
        let mut companions = 0;
        let mut s = Status {
            collisions: self.collisions,
            grazes: self.grazes,
            disruptions: self.disruptions,
            ejections: self.ejections,
            assisted_ejections: self.assisted_ejections,
            absorbed: self.absorbed,
            available_slots: self.max_bodies().saturating_sub(self.bodies.len()),
            actions_remaining: 2048 - self.commands.len(),
            tools: [Kind::Rocky, Kind::Ice, Kind::Giant, Kind::Dust, Kind::Dwarf].map(|kind| {
                ToolAvailability {
                    kind,
                    cost: kind.cost(),
                    min_mass: kind.mass_range().0,
                    max_mass: kind.mass_range().1,
                    unlocked: self.allowed(kind),
                    affordable: self.spent + kind.cost() <= self.budget() + 1e-8,
                }
            }),
            objectives: [None; 3],
            exhausted: self.exhausted(),
            years: self.tick as f64 * DT,
            remaining: (self.budget() - self.spent).max(0.0),
            planets: 0,
            calm: 0,
            habitable: 0,
            giants: 0,
            debris: 0,
            moons: 0,
            grown: 0,
            formed: 0,
            held_years: self.held_ticks as f64 * DT,
            progress: 0.0,
            condition: false,
            completed: self.completed,
            zone_inner: zone.0,
            zone_outer: zone.1,
        };
        let stars = self.companions();
        for body in self.bodies.iter().skip(1) {
            let o = self.orbit_among(body, &stars, zone);
            if self.moon_orbit(body).is_some() {
                s.moons += 1;
                if matches!(self.config.mission, Some(13..=15)) {
                    if let Some(host) = self.bodies.iter().find(|h| Some(h.id) == body.parent) {
                        if host.id == 1 && host.kind == Kind::Giant {
                            let spin = body.pos.minus(host.pos).cross(body.vel.minus(host.vel));
                            directions[usize::from(spin < 0.)] += 1;
                        }
                        if host.kind == Kind::Giant
                            && host.parent.is_none()
                            && self.orbit(host).calm
                        {
                            families.insert(host.id);
                        }
                    }
                }
                continue;
            }
            if o.calm {
                hot += usize::from(body.kind == Kind::Rocky && o.apoapsis < 0.7);
                cold += usize::from(body.kind == Kind::Ice && o.periapsis > 3.);
                if self.config.mission == Some(12) && matches!(body.kind, Kind::Rocky | Kind::Ice) {
                    if let Some(g) = self
                        .bodies
                        .iter()
                        .find(|b| b.id == 1 && b.kind == Kind::Giant && self.orbit(b).calm)
                    {
                        let a = g.pos.minus(self.bodies[0].pos);
                        let b = body.pos.minus(self.bodies[0].pos);
                        let ratio = b.norm() / a.norm();
                        let cosine = (a.x * b.x + a.y * b.y) / (a.norm() * b.norm());
                        if (0.95..=1.05).contains(&ratio)
                            && (libm::cos(70_f64.to_radians())..=libm::cos(50_f64.to_radians()))
                                .contains(&cosine)
                        {
                            companions += 1;
                        }
                    }
                }
            }
            s.grown += usize::from(body.mergers > 0 && o.calm);
            s.formed += usize::from(body.debris_origin && body.kind != Kind::Dust && o.calm);
            if body.kind == Kind::Dust {
                s.debris += usize::from(o.calm);
            } else if body.kind != Kind::Dwarf {
                s.planets += 1;
                s.calm += usize::from(o.calm);
            }
            s.habitable += usize::from(o.habitable);
            s.giants += usize::from(body.kind == Kind::Giant && o.calm);
        }
        if let Some(m) = self.config.mission {
            let goal = |label, current, target| {
                Some(Objective {
                    label,
                    current,
                    target,
                })
            };
            {
                let garden = self
                    .bodies
                    .iter()
                    .any(|b| b.id == 1 && b.mergers == 0 && self.orbit(b).habitable);
                let inner_formed = self
                    .bodies
                    .iter()
                    .filter(|b| {
                        b.debris_origin
                            && b.kind != Kind::Dust
                            && self.orbit(b).calm
                            && self.bodies.iter().any(|g| {
                                g.kind == Kind::Giant
                                    && self.orbit(b).apoapsis < self.orbit(g).periapsis
                            })
                    })
                    .count();
                s.objectives = match m {
                    2 => [goal("Calm small worlds", s.calm - s.giants, 3), None, None],
                    3 => [goal("Calm worlds from debris", s.formed, 2), None, None],
                    4 => [
                        goal("Calm worlds from debris", s.formed, 1),
                        goal("Original garden preserved", usize::from(garden), 1),
                        None,
                    ],
                    5 => [
                        goal("Calm inner worlds from debris", inner_formed, 2),
                        goal("Giant survives", s.giants, 1),
                        None,
                    ],
                    6 => [
                        goal(
                            "Initially bound worlds ejected",
                            self.assisted_ejections as usize,
                            1,
                        ),
                        None,
                        None,
                    ],
                    7 => [goal("Bound moons", s.moons, 2), None, None],
                    8 => [
                        goal(
                            "Librating resonant pairs",
                            self.resonances.iter().filter(|r| r.librating).count(),
                            1,
                        ),
                        None,
                        None,
                    ],
                    9 => [
                        goal("Calm worlds from debris", s.formed, 2),
                        goal("Potential gardens", s.habitable, 1),
                        goal("Bound moons", s.moons, 1),
                    ],
                    0 => [goal("Calm worlds", s.calm, 1), None, None],
                    1 => [goal("Potential gardens", s.habitable, 1), None, None],
                    10 => [goal("Potential gardens", s.habitable, 2), None, None],
                    11 => [
                        goal("Calm rock inside 0.7 AU", hot, 1),
                        goal("Calm ice beyond 3 AU", cold, 2),
                        None,
                    ],
                    12 => [goal("Companions in formation", companions, 1), None, None],
                    13 => [
                        goal("Counterclockwise moons", directions[0], 1),
                        goal("Clockwise moons", directions[1], 1),
                        None,
                    ],
                    14 => [
                        goal("Calm giants with moons", families.len(), 2),
                        None,
                        None,
                    ],
                    15 => [
                        goal("Potential gardens", s.habitable, 2),
                        goal("Calm ice beyond 3 AU", cold, 2),
                        goal("Calm giants with moons", families.len(), 1),
                    ],
                    _ => unreachable!("validated mission"),
                };
            }
        }
        if let Some(plan) = self.contract() {
            s.objectives = plan.objectives(self);
        }
        if let Some(hold_years) = self.hold_years() {
            s.condition = s.objectives.iter().flatten().all(|g| g.current >= g.target);
            s.progress = if self.completed {
                1.0
            } else if hold_years > 0.0 {
                (s.held_years / hold_years).min(1.0)
            } else {
                f64::from(s.condition)
            };
        }
        s
    }
}
