use celestial_sim::contracts::{plan, valid};
use celestial_sim::*;

fn start(number: u32) -> World {
    World::new(Config {
        mission: None,
        contract: Some(number),
        ..Config::default()
    })
    .unwrap()
}
fn play(number: u32, scale: f64) -> World {
    let mut world = start(number);
    let plan = plan(number);
    for command in plan.solution(&world, scale) {
        world
            .apply(command.clone())
            .unwrap_or_else(|e| panic!("contract {number}: {e} for {command:?}"));
    }
    world.advance((plan.hold_years * 512.) as u32 + 8);
    world
}
fn assert_winnable(numbers: impl Iterator<Item = u32>) {
    // Debug builds check a sample; release builds check everything.
    let numbers: Vec<u32> = numbers
        .step_by(if cfg!(debug_assertions) { 23 } else { 1 })
        .collect();
    std::thread::scope(|scope| {
        for share in numbers.chunks(numbers.len().div_ceil(4)) {
            scope.spawn(move || assert_share(share));
        }
    });
}
fn assert_share(numbers: &[u32]) {
    for &number in numbers {
        // Half-mass worlds win every medal; full-mass worlds still fit the budget.
        for scale in [0.5, 1.] {
            let world = play(number, scale);
            let status = world.status();
            assert!(
                world.completed,
                "contract {number} at {scale}: {} {:?}",
                plan(number).definition().brief,
                status.objectives
            );
            let medals = world.assessment(&status).mastery;
            assert_eq!(medals.len(), 3);
            for medal in medals {
                assert!(
                    medal.earned || (scale == 1. && medal.code == "economy"),
                    "contract {number}: {}",
                    medal.label
                );
            }
        }
    }
}

#[test]
fn the_first_two_hundred_contracts_are_winnable_with_every_medal() {
    assert_winnable(1..=200);
}

#[test]
fn a_year_of_daily_contracts_is_winnable_with_every_medal() {
    assert_winnable((1..=12).flat_map(|m| (1..=31).map(move |d| 20_260_000 + m * 100 + d)));
}

#[test]
fn a_year_of_dailies_with_second_suns_and_trojans_is_winnable() {
    assert_winnable((1..=12).flat_map(|m| (1..=31).map(move |d| 20_270_000 + m * 100 + d)));
}

#[test]
fn later_contracts_bring_second_suns_and_trojans_and_early_ones_never_change() {
    let briefs = |range: std::ops::Range<u32>| -> String {
        range.map(|n| plan(n).definition().brief).collect()
    };
    let later = briefs(12..200);
    for words in [
        "Beside a second sun",
        "Around two suns",
        "giant's own orbit",
        "circling the second sun",
    ] {
        assert!(later.contains(words), "{words}");
    }
    let early = briefs(1..12) + &briefs(20_261_201..20_261_232);
    assert!(!early.contains("sun") && !early.contains("own orbit"));
}

#[test]
fn contracts_are_fixed_by_their_number_and_start_unfinished() {
    let mut briefs = std::collections::BTreeSet::new();
    for number in 1..=60 {
        let world = start(number);
        assert_eq!(world, start(number));
        let status = world.status();
        assert!(!status.condition && !world.completed);
        assert!(status.objectives[0].is_some());
        assert_eq!(status.remaining, plan(number).budget);
        briefs.insert(plan(number).definition().brief);
    }
    assert!(briefs.len() > 40, "only {} distinct briefs", briefs.len());
}

#[test]
fn contracts_validate_numbers_choose_their_star_and_replay_exactly() {
    for number in [0, 100_000, 20_261_301, 20_260_100, 20_260_132, u32::MAX] {
        assert!(!valid(number));
        assert!(World::new(Config {
            mission: None,
            contract: Some(number),
            ..Config::default()
        })
        .is_err());
    }
    assert!(World::new(Config {
        mission: Some(0),
        contract: Some(1),
        ..Config::default()
    })
    .is_err());
    let world = play(20_261_225, 1.);
    assert_eq!(world.config.star_mass, plan(20_261_225).star_mass);
    let replayed = World::from_replay(world.replay()).unwrap();
    assert_eq!(replayed.bodies, world.bodies);
    assert!(replayed.completed);
    assert!(world.checkpoint().is_err());
    // Sandbox-only tools stay out of contracts.
    assert!(start(5)
        .apply(Command::SeedSwarm {
            count: 100,
            disorder: 0.
        })
        .is_err());
}
#[test]
fn old_configurations_load_and_sandboxes_export_without_a_contract() {
    let config: Config =
        serde_json::from_str(r#"{"seed":1,"mission":null,"star_mass":1}"#).unwrap();
    assert!(config.is_sandbox());
    assert!(!serde_json::to_string(&config).unwrap().contains("contract"));
}
