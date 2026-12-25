//! The long watch: a rescue without an end. One living world, and a sky that keeps
//! sending intruders, a little faster each year. Matter for burns trickles in. Like
//! every contract it lives in a number of its own, so a watch replays exactly.
use crate::contracts::{Dice, Goal, Plan, Resident};
use crate::rescues::{Threat, ARRIVALS, MAX_THREATS};
use crate::*;

pub const FIRST: u32 = 2_000_001;
pub const LAST: u32 = 2_099_999;
/// Ticks between looks at the calendar, a quarter of a year.
const LOOK: u64 = 128;
/// A sky this full is danger enough.
const CROWD: usize = 28;
const START_MATTER: f64 = 3.;
/// Years of watching that earn one more burn.
const INCOME_YEARS: f64 = 2.;

pub fn is_watch(number: u32) -> bool {
    (FIRST..=LAST).contains(&number)
}
pub(crate) fn plan(number: u32) -> Plan {
    Plan {
        number,
        star_mass: [1., 0.7, 1.4][Dice::new(number, 1).below(3)],
        goals: [Some((Goal::Heirloom, 1)), None, None],
        resident: Resident::Garden,
        threats: [None; MAX_THREATS],
        hold_years: 60.,
        budget: START_MATTER,
        economy: 30.,
        moves: 30,
    }
}
/// Matter granted by `tick`, in whole burns.
pub(crate) fn budget(tick: u64) -> f64 {
    START_MATTER + (tick as f64 * DT / INCOME_YEARS).floor()
}
/// Quarter years from one intruder to the next: two and a half years at first, six
/// months by year 40.
fn gap(quarter: u64) -> u64 {
    10 - (quarter / 20).min(8)
}
fn threat(number: u32, wave: u32, roll: u32) -> Threat {
    let mut dice = Dice::new(number, 100 + wave + 1000 * roll);
    let (kind, mass) = match dice.below(if wave < 3 { 2 } else { 6 }) {
        0 => (Kind::Ice, 0.2),
        1 => (Kind::Rocky, 0.5),
        2 => (Kind::Ice, 2.),
        3 => (Kind::Rocky, 4.),
        4 if wave > 8 => (Kind::Giant, 12.),
        _ => (Kind::Rocky, 1.),
    };
    let years = 1.4 + dice.below(8) as f64 * 0.1;
    let (along, out) = ARRIVALS[dice.below(ARRIVALS.len())];
    Threat {
        kind,
        mass,
        years,
        along,
        out,
    }
}

impl World {
    /// Whether this run is a long watch, where burns do not restart the clock.
    pub(crate) fn watching(&self) -> bool {
        self.config.contract.is_some_and(is_watch)
    }
    /// Sends the intruder that is due now, if one is.
    pub(crate) fn call_intruder(&mut self) {
        let Some(number) = self.config.contract.filter(|&n| is_watch(n)) else {
            return;
        };
        if self.foreseen || self.completed || !self.tick.is_multiple_of(LOOK) {
            return;
        }
        let quarter = self.tick / LOOK;
        let (mut wave, mut due) = (0, 0);
        while due < quarter {
            due += gap(due);
            wave += 1;
        }
        let garden = self.bodies.get(1).is_some_and(|b| b.id == 1);
        if due != quarter || !garden || self.bodies.len() >= CROWD {
            return;
        }
        if self.tick == 0 {
            // The first one must be a real danger, or the lesson is lost.
            for roll in 0..12 {
                let mut trial = self.clone();
                trial.send_intruder(&threat(number, wave, roll));
                let doomed = trial
                    .outlook(1)
                    .is_ok_and(|ahead| ahead.fate == forecast::Fate::Contact);
                if doomed || roll == 11 {
                    *self = trial;
                    return;
                }
            }
        }
        self.send_intruder(&threat(number, wave, 0));
        let id = self.bodies.last().expect("just sent").id;
        self.emit(
            EventKind::Intruder,
            id,
            format!("World {id} falls out of the dark toward World 1"),
        );
    }
}
pub(crate) fn definition(number: u32) -> contracts::Definition {
    const SKIES: [&str; 8] = [
        "Restless sky",
        "Long winter",
        "Iron rain",
        "Broken belt",
        "The slow siege",
        "Wolves at the door",
        "A thousand sparks",
        "Dark tide",
    ];
    contracts::Definition {
        name: SKIES[Dice::new(number, 2).below(SKIES.len())].into(),
        brief: "One living world, and intruders that never stop coming. Turn each one aside. How many years can you keep the lights on?".into(),
        hint: "A burn costs 1 matter and you earn 1 every 2 years. Burn early and gently, let a miss be a miss, and remember that World 1 can step aside. What you turn away may come back.".into(),
        budget: START_MATTER,
        hold_years: plan(number).hold_years,
        unlock: "Sixty years. The sky has given up".into(),
        launch_speed: LAUNCH_SPEED,
    }
}
