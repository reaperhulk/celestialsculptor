use celestial_sim::forecast::Fate;
use celestial_sim::*;

fn sandbox() -> World {
    World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap()
}
fn launch(kind: Kind, mass: f64, radius: f64, angle: f64, speed: f64, radial: f64) -> Command {
    Command::LaunchVector {
        kind,
        mass,
        radius,
        angle,
        speed,
        radial,
    }
}

#[test]
fn a_forecast_matches_the_launch_it_previews_and_changes_nothing() {
    let mut world = sandbox();
    world
        .apply(launch(Kind::Giant, 300., 3., 1., 1., 0.))
        .unwrap();
    world.advance(100);
    let untouched = world.clone();
    let command = launch(Kind::Rocky, 1., 1.4, 0.3, 0.9, 0.2);
    let forecast = world.forecast(command.clone()).unwrap();
    assert_eq!(world, untouched);

    world.apply(command).unwrap();
    let ticks = (forecast.years / DT).round() as u32;
    world.advance(ticks);
    let body = world.bodies.last().unwrap();
    let end = body.pos.minus(world.bodies[0].pos);
    assert_eq!(*forecast.path.last().unwrap(), end);
    assert!(forecast.path.len() > 100);
    assert!(forecast.lost.is_empty());
}

#[test]
fn forecasts_name_the_fate_of_a_launch() {
    let mut world = sandbox();
    let fate = |world: &mut World, c| world.forecast(c).unwrap();
    let calm = fate(&mut world, launch(Kind::Rocky, 1., 1.1, 0., 1., 0.));
    assert_eq!((calm.fate, calm.habitable), (Fate::Calm, true));
    let star = fate(&mut world, launch(Kind::Rocky, 1., 1., 0., 0.02, 0.));
    assert_eq!(star.fate, Fate::Star);
    assert!(star.years > 0. && star.years < 1.);
    let gone = fate(&mut world, launch(Kind::Rocky, 1., 1., 0., 1., 1.5));
    assert_eq!(gone.fate, Fate::Escape);

    world
        .apply(launch(Kind::Rocky, 5., 1., 0.5, -1., 0.))
        .unwrap();
    let hit = fate(&mut world, launch(Kind::Rocky, 1., 1., 0., 1., 0.));
    assert_eq!((hit.fate, hit.other), (Fate::Contact, Some(1)));
    assert!(world.forecast(Command::Spin { id: 1, rate: 1. }).is_err());
}

#[test]
fn aimed_launches_keep_the_speed_limits_and_replay_exactly() {
    let mut world = sandbox();
    assert!(world
        .apply(launch(Kind::Rocky, 1., 1., 0., 2., 1.))
        .is_err());
    world
        .apply(launch(Kind::Rocky, 1., 1., 0., 0.8, 0.5))
        .unwrap();
    let body = &world.bodies[1];
    let circular = (G * (1. + body.mass)).sqrt();
    assert!((body.vel.x / circular - 0.5).abs() < 1e-12);
    assert!((body.vel.y / circular - 0.8).abs() < 1e-12);
    assert!(body.initially_bound);
    world
        .apply(launch(Kind::Rocky, 1., 2., 0., 1.1, -1.1))
        .unwrap();
    assert!(!world.bodies[2].initially_bound);

    let mut capped = World::new(Config {
        mission: Some(6),
        ..Config::default()
    })
    .unwrap();
    assert!(capped
        .apply(launch(Kind::Rocky, 1., 1.6, 0., 1., 1.))
        .is_err());
}
