use celestial_sim::contracts::plan;
use celestial_sim::forecast::Fate;
use celestial_sim::rescues::{COUNT, FIRST, LAST};
use celestial_sim::*;

fn start(number: u32) -> World {
    World::new(Config {
        mission: None,
        contract: Some(number),
        ..Config::default()
    })
    .unwrap()
}
fn survives(mut world: World, ticks: u32) -> bool {
    for _ in 0..ticks.div_ceil(64) {
        world.advance(64);
        let garden = world.bodies.iter().find(|b| b.id == 1);
        if garden.is_none_or(|b| b.mergers > 0) {
            return false;
        }
        if world.completed {
            return true;
        }
    }
    world.completed
}
/// One burn per intruder, all in the first instant.
fn search(world: &World, next: u32, last: u32, ticks: u32) -> Option<Vec<Command>> {
    if next > last {
        return survives(world.clone(), ticks).then(Vec::new);
    }
    for (tangential, radial) in [(0.1, 0.), (-0.1, 0.), (0., 0.1), (0., -0.1)] {
        let mut trial = world.clone();
        let burn = Command::Nudge {
            id: next,
            tangential,
            radial,
        };
        trial.apply(burn.clone()).unwrap();
        if let Some(mut rest) = search(&trial, next + 1, last, ticks) {
            rest.insert(0, burn);
            return Some(rest);
        }
    }
    None
}

#[test]
fn every_rescue_is_lost_by_waiting_and_won_with_every_medal_by_early_burns() {
    let numbers: Vec<u32> = (FIRST..=LAST)
        .step_by(if cfg!(debug_assertions) { 13 } else { 1 })
        .collect();
    std::thread::scope(|scope| {
        for share in numbers.chunks(numbers.len().div_ceil(4)) {
            scope.spawn(move || {
                for &number in share {
                    let world = start(number);
                    let plan = plan(number);
                    let ticks = (plan.hold_years * 512.) as u32 + 8;
                    assert!(!survives(world.clone(), ticks), "{number} needs no rescue");
                    let burns = search(&world, 2, world.bodies.len() as u32 - 1, ticks)
                        .unwrap_or_else(|| panic!("{number} has no answer: {:?}", plan.threats));
                    for spared in 0..burns.len() {
                        let mut careless = world.clone();
                        for (i, burn) in burns.iter().enumerate() {
                            if i != spared {
                                careless.apply(burn.clone()).unwrap();
                            }
                        }
                        assert!(!survives(careless, ticks), "{number}: {spared} is harmless");
                    }
                    let mut played = world;
                    for burn in burns {
                        played.apply(burn).unwrap();
                    }
                    played.advance(ticks);
                    let medals = played.assessment(&played.status()).mastery;
                    assert!(medals.iter().all(|m| m.earned), "{number}: {medals:?}");
                }
            });
        }
    });
}

#[test]
fn the_outlook_sees_every_first_intruder_coming() {
    for number in FIRST..FIRST + COUNT {
        let mut world = start(number);
        let untouched = world.clone();
        let garden = world.outlook(1).unwrap();
        assert_eq!(world, untouched);
        assert_eq!(garden.fate, Fate::Contact, "{number}");
        let other = garden.other.unwrap();
        assert!(other > 1);
        let planned = plan(number).threats[0].unwrap().years;
        assert!(garden.years < planned + 0.1, "{number}: {}", garden.years);
        // The same meeting, seen from the other side.
        assert_eq!(world.outlook(other).unwrap().other, Some(1));
        assert_eq!(start(number), untouched);
    }
}

#[test]
fn a_burn_forecast_matches_the_burn() {
    let mut world = start(FIRST);
    let burn = Command::Nudge {
        id: 2,
        tangential: 0.,
        radial: 0.1,
    };
    let forecast = world.forecast(burn.clone()).unwrap();
    world.apply(burn).unwrap();
    world.advance((forecast.years / DT).round() as u32);
    let body = world.bodies.iter().find(|b| b.id == 2).unwrap();
    assert_eq!(
        *forecast.path.last().unwrap(),
        body.pos.minus(world.bodies[0].pos)
    );
    assert!(world.outlook(0).is_err());
    assert!(world.outlook(99).is_err());
}
