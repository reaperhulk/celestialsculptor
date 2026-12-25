//! The long watch: idle hands lose early, careful ones last, and every run replays.
use celestial_sim::forecast::Fate;
use celestial_sim::watch::FIRST;
use celestial_sim::*;

fn start(number: u32) -> World {
    World::new(Config {
        mission: None,
        contract: Some(number),
        ..Config::default()
    })
    .unwrap()
}
fn standing(world: &World) -> bool {
    world.bodies.iter().any(|b| b.id == 1 && b.mergers == 0)
}
/// Every quarter year, looks four years ahead and spends one burn on what it sees.
fn keep(number: u32, awake: bool) -> (f64, World) {
    let mut world = start(number);
    while standing(&world) && !world.completed {
        if awake {
            let outlook = world.outlook(1).unwrap();
            if let (Fate::Contact, Some(other)) = (outlook.fate, outlook.other) {
                let best = [
                    (0.05, 0.),
                    (-0.05, 0.),
                    (0., 0.05),
                    (0., -0.05),
                    (0.1, 0.),
                    (-0.1, 0.),
                    (0., 0.1),
                    (0., -0.1),
                ]
                .into_iter()
                .filter_map(|(tangential, radial)| {
                    let mut trial = world.clone();
                    trial
                        .apply(Command::Nudge {
                            id: other,
                            tangential,
                            radial,
                        })
                        .ok()?;
                    let next = trial.outlook(1).unwrap();
                    let clear = if next.fate == Fate::Contact {
                        next.years
                    } else {
                        9.
                    };
                    Some((clear, trial))
                })
                .max_by(|a, b| a.0.total_cmp(&b.0));
                if let Some((clear, trial)) = best {
                    if clear > outlook.years + 0.1 {
                        world = trial;
                    }
                }
            }
        }
        world.advance(128);
    }
    (world.held_ticks as f64 * DT, world)
}
#[test]
fn a_watch_is_lost_by_waiting_and_kept_by_attention() {
    let numbers = FIRST..FIRST + if cfg!(debug_assertions) { 1 } else { 4 };
    let kept: Vec<f64> = std::thread::scope(|scope| {
        let runs: Vec<_> = numbers
            .map(|number| {
                scope.spawn(move || {
                    let (idle, _) = keep(number, false);
                    assert!(idle < 4., "{number} needs no watch: {idle}");
                    let (years, world) = keep(number, true);
                    assert!(world.bodies.len() < MISSION_MAX_BODIES);
                    assert!(world.spent <= world.budget());
                    years
                })
            })
            .collect();
        runs.into_iter().map(|run| run.join().unwrap()).collect()
    });
    assert!(kept.iter().all(|&years| years > 12.), "{kept:?}");
}
#[test]
fn matter_trickles_in_and_burns_do_not_restart_the_clock() {
    let mut world = start(FIRST);
    let first = world.budget();
    world
        .apply(Command::Nudge {
            id: 2,
            tangential: 0.,
            radial: 0.1,
        })
        .unwrap();
    world.advance(512);
    world
        .apply(Command::Nudge {
            id: 2,
            tangential: 0.,
            radial: 0.05,
        })
        .unwrap();
    world.advance(8);
    assert_eq!(world.held_ticks, 520);
    world.advance(512);
    assert_eq!(world.budget(), first + 1.);
}
#[test]
fn a_watch_replays_and_forecasts_only_what_is_in_the_sky() {
    let mut world = start(FIRST + 1);
    world
        .apply(Command::Nudge {
            id: 2,
            tangential: 0.,
            radial: 0.1,
        })
        .unwrap();
    let before = world.clone();
    let ahead = world.outlook(1).unwrap();
    assert_eq!(world, before);
    assert!(ahead.other.is_none_or(|id| id == 2));
    world.advance(512 * 4);
    let sent = world
        .events
        .iter()
        .filter(|e| e.kind == EventKind::Intruder)
        .count();
    assert_eq!(sent, 1, "one more has come by year four");
    assert_eq!(World::from_replay(world.replay()).unwrap(), world);
}
#[test]
fn every_watch_opens_with_a_real_danger() {
    for number in FIRST..FIRST + 200 {
        let mut world = start(number);
        assert_eq!(world.bodies.len(), 3);
        assert_eq!(world.spent, 0.);
        assert_eq!(world.outlook(1).unwrap().fate, Fate::Contact, "{number}");
    }
}
