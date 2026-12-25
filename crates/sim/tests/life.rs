//! Life on calm worlds: slow to grow, quick to lose, and only ever a witness.
use celestial_sim::*;

fn world(radius: f64, speed: f64) -> World {
    let mut w = World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap();
    launch(&mut w, Kind::Rocky, 1., radius, 0., speed);
    w
}
fn launch(w: &mut World, kind: Kind, mass: f64, radius: f64, angle: f64, speed: f64) {
    w.apply(Command::LaunchMass {
        kind,
        mass,
        radius,
        angle,
        speed,
    })
    .unwrap();
}
fn news(w: &World) -> Vec<&str> {
    w.events
        .iter()
        .filter(|e| e.kind == EventKind::Life)
        .map(|e| e.text.as_str())
        .collect()
}
#[test]
fn a_calm_garden_grows_through_every_stage() {
    let mut w = world(1.1, 1.);
    let mut reached = vec![];
    for year in 1..=90 {
        w.advance(512);
        if w.life[0].stage() > reached.len() {
            reached.push(year);
        }
    }
    assert_eq!(reached, life::STAGES);
    assert_eq!(news(&w).len(), 4);
    assert!(w.life[0].valid());
}
#[test]
fn nothing_grows_outside_the_band_or_on_a_giant() {
    let mut w = world(2.5, 1.);
    launch(&mut w, Kind::Giant, 100., 1.1, 2., 1.);
    w.advance(512 * 8);
    assert!(w.life.is_empty());
}
#[test]
fn a_moon_shares_the_climate_of_its_giant() {
    let mut w = world(4., 1.);
    launch(&mut w, Kind::Giant, 300., 1.15, 2., 1.);
    w.apply(Command::LaunchMoon {
        parent: 2,
        kind: Kind::Rocky,
        mass: 0.5,
        distance: 0.02,
        angle: 0.,
        speed: 1.,
    })
    .unwrap();
    w.advance(512 * 6);
    assert_eq!(w.life.len(), 1);
    assert_eq!((w.life[0].id, w.life[0].stage()), (3, 1));
}
#[test]
fn a_failed_climate_undoes_what_calm_years_built() {
    let mut w = world(1.1, 1.);
    w.advance(512 * 12);
    assert_eq!(w.life[0].stage(), 1);
    w.apply(Command::Nudge {
        id: 1,
        tangential: 0.05,
        radial: 0.05,
    })
    .unwrap();
    while w.orbit(&w.bodies[1]).habitable {
        w.apply(Command::Nudge {
            id: 1,
            tangential: 0.05,
            radial: 0.05,
        })
        .unwrap();
    }
    w.advance(512 * 4);
    assert!(w.life.is_empty());
    assert!(news(&w).last().unwrap().contains("climate of World 1"));
}
#[test]
fn a_comet_is_a_setback_and_a_planet_is_the_end() {
    // The striker starts just ahead and is pulled in.
    let strike = |mass: f64| {
        let mut w = world(1.1, 1.);
        w.advance(512 * 6);
        let at = w.bodies[1].pos;
        let grown = w.life[0].ticks;
        launch(
            &mut w,
            Kind::Ice,
            mass,
            at.norm(),
            libm::atan2(at.y, at.x) + 0.0045,
            1.,
        );
        while w.collisions == 0 {
            w.step();
            assert!(w.tick < 512 * 12, "missed");
        }
        (w.life.first().map_or(0, |l| l.ticks), grown, w)
    };
    let (left, grown, _) = strike(0.1);
    assert!(left > grown / 3 && left < grown, "{left} of {grown}");
    let (left, _, w) = strike(1.);
    assert_eq!(left, 0);
    assert!(news(&w).last().unwrap().contains("ended life on World 1"));
}
#[test]
fn life_survives_checkpoints_and_replays() {
    let mut w = world(1.1, 1.);
    w.advance(512 * 6 + 77);
    let replay = w.replay();
    let restored = World::from_checkpoint(&w.checkpoint().unwrap(), &replay).unwrap();
    assert_eq!(restored.life, w.life);
}
#[test]
fn a_rescue_defends_a_world_with_cities() {
    let w = World::new(Config {
        mission: None,
        contract: Some(rescues::FIRST),
        ..Config::default()
    })
    .unwrap();
    assert_eq!(w.life[0].stage(), 3);
}
#[test]
fn life_can_be_carried_to_a_world_that_can_keep_it() {
    let mut w = World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap();
    for radius in [1., 2.4] {
        w.apply(Command::Launch {
            kind: Kind::Rocky,
            radius,
            angle: 0.,
            speed: 1.,
        })
        .unwrap();
    }
    let bring = |id, years| Command::Settle { id, years };
    assert!(w.apply(bring(2, 18)).is_err(), "too cold");
    assert!(w.apply(bring(0, 18)).is_err() && w.apply(bring(1, 0)).is_err());
    w.apply(bring(1, 18)).unwrap();
    assert_eq!(w.life[0].stage(), 2);
    assert!(w.apply(bring(1, 18)).is_err(), "already there");
    w.advance(512 * 23);
    assert_eq!(w.life[0].stage(), 3, "and goes on from there");
    assert_eq!(World::from_replay(w.replay()).unwrap(), w);
    let mut mission = World::new(Config::default()).unwrap();
    mission
        .apply(Command::Launch {
            kind: Kind::Rocky,
            radius: 1.,
            angle: 0.,
            speed: 1.,
        })
        .unwrap();
    assert!(mission.apply(bring(1, 18)).is_err());
}

#[test]
fn a_moon_as_light_as_ours_stays_bare_beside_a_living_world() {
    let mut w = world(1.05, 1.);
    w.apply(Command::LaunchMoon {
        parent: 1,
        kind: Kind::Rocky,
        mass: 0.012,
        distance: 0.004,
        angle: 0.,
        speed: 1.,
    })
    .unwrap();
    w.advance(512 * 7);
    assert_eq!(w.status().moons, 1);
    assert_eq!(w.life.iter().map(|l| l.id).collect::<Vec<_>>(), [1]);
    assert!(w.apply(Command::Settle { id: 2, years: 18 }).is_err());
}
