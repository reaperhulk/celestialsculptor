//! A star's last days: what it swallows, what it lets go, and what stays exact.
use celestial_sim::{aging::Stage, *};

fn system(worlds: &[(f64, Kind)]) -> World {
    let mut w = World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap();
    for (i, &(radius, kind)) in worlds.iter().enumerate() {
        w.apply(Command::LaunchMass {
            kind,
            mass: if kind == Kind::Giant { 20. } else { 1. },
            radius,
            angle: i as f64 * 2.,
            speed: 1.,
        })
        .unwrap();
    }
    w
}
const YEAR: u32 = 512;

#[test]
fn a_giant_swallows_the_near_worlds_and_warms_the_far_ones() {
    let mut w = system(&[(0.5, Kind::Rocky), (1.2, Kind::Rocky), (4.5, Kind::Ice)]);
    let far = |w: &World| {
        let body = w.bodies.iter().find(|b| b.id == 3).unwrap();
        w.orbit(body)
    };
    assert!(!far(&w).habitable);
    w.apply(Command::AgeStar).unwrap();
    assert_eq!(w.star_age().unwrap().stage, Stage::Giant);
    w.advance(YEAR * 19);
    assert!(far(&w).habitable);
    w.advance(YEAR);
    let ids: Vec<_> = w.bodies.iter().map(|b| b.id).collect();
    assert_eq!(ids, [0, 2, 3]);
    assert!(w.bodies[0].radius > 0.9);
    assert!(w
        .events
        .iter()
        .any(|e| e.kind == EventKind::Star && e.text.contains("sheds")));
}
#[test]
fn a_shed_star_leaves_a_dwarf_and_wider_orbits() {
    let mut w = system(&[(1.3, Kind::Rocky)]);
    w.apply(Command::AgeStar).unwrap();
    w.advance(YEAR * 20);
    let (before, mass) = (w.balances(), w.bodies[0].mass);
    let old = w.orbit(&w.bodies[1]);
    w.advance(YEAR * 6);
    let after = w.balances();
    assert_eq!(w.star_age().unwrap().stage, Stage::Dwarf);
    assert!((w.bodies[0].mass / mass - 0.54).abs() < 1e-3);
    // Slow loss keeps the angular momentum of an orbit, so it widens as the mass falls.
    let new = w.orbit(&w.bodies[1]);
    let widened = (new.periapsis + new.apoapsis) / (old.periapsis + old.apoapsis);
    assert!((widened * 0.54 - 1.).abs() < 0.05, "{widened}");
    assert!(new.bound);
    assert!((after.mass - before.mass).abs() < 1e-12);
    assert!(after.momentum.minus(before.momentum).norm() < 1e-10);
    assert!((after.angular_momentum - before.angular_momentum).abs() < 1e-10);
    let (inner, outer) = w.zone();
    assert!(inner > 0.25 && outer < 0.6, "{inner} {outer}");
}
#[test]
fn a_garden_can_begin_again_beside_the_dwarf() {
    let mut w = system(&[]);
    w.apply(Command::AgeStar).unwrap();
    w.advance(YEAR * 27);
    w.apply(Command::Launch {
        kind: Kind::Rocky,
        radius: 0.4,
        angle: 0.,
        speed: 1.,
    })
    .unwrap();
    w.advance(YEAR * 6);
    assert_eq!(w.life.len(), 1);
    assert_eq!(w.life[0].stage(), 1);
}
#[test]
fn only_a_young_sandbox_star_can_age_and_nothing_starts_inside_it() {
    let mut challenge = World::new(Config::default()).unwrap();
    assert!(challenge.apply(Command::AgeStar).is_err());
    let mut w = system(&[]);
    w.apply(Command::AgeStar).unwrap();
    assert!(w.apply(Command::AgeStar).is_err());
    w.advance(YEAR * 20);
    let launch = |radius| Command::Launch {
        kind: Kind::Rocky,
        radius,
        angle: 0.,
        speed: 1.,
    };
    assert!(w.apply(launch(0.7)).is_err());
    assert!(w.apply(launch(1.5)).is_ok());
}
#[test]
fn an_old_star_replays_and_reloads_exactly() {
    let mut w = system(&[(1.4, Kind::Rocky), (3.5, Kind::Giant)]);
    w.apply(Command::AgeStar).unwrap();
    w.advance(YEAR * 22 + 3);
    let reload = World::from_checkpoint(&w.checkpoint().unwrap(), &w.replay()).unwrap();
    assert_eq!(reload, w);
    let mut a = w.clone();
    let mut b = reload;
    a.advance(YEAR * 2);
    b.advance(YEAR * 2);
    assert_eq!(a, b);
    assert_eq!(World::from_replay(a.replay()).unwrap(), a);
}
#[test]
fn a_crowd_large_enough_for_the_split_scheme_ages_the_same_way() {
    let mut w = system(&[(0.6, Kind::Rocky)]);
    w.apply(Command::SeedSwarm {
        count: 600,
        disorder: 0.1,
    })
    .unwrap();
    w.apply(Command::AgeStar).unwrap();
    w.advance(YEAR * 20 + 40);
    let reload = World::from_checkpoint(&w.checkpoint().unwrap(), &w.replay()).unwrap();
    let mut a = w.clone();
    let mut b = reload;
    a.advance(120);
    b.advance(120);
    assert_eq!(a.bodies, b.bodies);
    assert!(!w.bodies.iter().any(|b| b.id == 1));
}
#[test]
fn a_black_hole_pulls_exactly_as_its_star_did_but_nothing_lives_beside_it() {
    let mut w = system(&[(1.1, Kind::Rocky), (3., Kind::Giant)]);
    w.advance(YEAR * 6);
    assert_eq!(w.life[0].stage(), 1);
    let mut lit = w.clone();
    let before = w.balances().angular_momentum;
    w.apply(Command::Collapse).unwrap();
    assert_eq!(w.balances().angular_momentum, before);
    assert_eq!(w.star_age().unwrap().stage, Stage::Hole);
    lit.advance(YEAR * 4);
    w.advance(YEAR * 4);
    for (a, b) in w.bodies.iter().zip(&lit.bodies) {
        assert_eq!((a.pos, a.vel), (b.pos, b.vel));
    }
    assert!(w.life.iter().all(|l| l.stage() == 0));
    assert!(!w.orbit(&w.bodies[1]).habitable);
    assert!(w.apply(Command::Collapse).is_err());
    assert!(w.apply(Command::AgeStar).is_err());
    let reload = World::from_checkpoint(&w.checkpoint().unwrap(), &w.replay()).unwrap();
    assert_eq!(reload, w);
    assert_eq!(World::from_replay(w.replay()).unwrap(), w);
}
#[test]
fn an_old_star_can_collapse_at_any_age_and_stops_aging() {
    let mut challenge = World::new(Config::default()).unwrap();
    assert!(challenge.apply(Command::Collapse).is_err());
    let mut w = system(&[(2.5, Kind::Rocky)]);
    w.apply(Command::AgeStar).unwrap();
    w.advance(YEAR * 22);
    w.apply(Command::Collapse).unwrap();
    let (mass, radius) = (w.bodies[0].mass, w.bodies[0].radius);
    w.advance(YEAR * 10);
    assert_eq!((w.bodies[0].mass, w.bodies[0].radius), (mass, radius));
    assert_eq!(World::from_replay(w.replay()).unwrap(), w);
}

#[test]
fn an_exploding_star_loses_its_round_orbits_but_not_a_world_far_out_on_a_long_one() {
    let mut w = system(&[(1., Kind::Rocky), (2., Kind::Giant)]);
    w.apply(Command::LaunchMass {
        kind: Kind::Ice,
        mass: 1.,
        radius: 5.,
        angle: 1.,
        speed: 0.6,
    })
    .unwrap();
    w.advance(YEAR / 2 + 3);
    let before = w.balances();
    w.apply(Command::Explode).unwrap();
    let after = w.balances();
    assert!((after.mass - before.mass).abs() < 1e-12);
    assert!(after.momentum.minus(before.momentum).norm() < 1e-10);
    assert!((after.angular_momentum - before.angular_momentum).abs() < 1e-10);
    assert!((after.energy_balance - before.energy_balance).abs() < 1e-9);
    assert_eq!(w.star_age().unwrap().stage, Stage::Pulsar);
    let bound: Vec<_> = w.bodies[1..].iter().map(|b| w.orbit(b).bound).collect();
    assert_eq!(bound, [false, false, true]);
    assert!(w.apply(Command::Explode).is_err());
    assert!(w.apply(Command::AgeStar).is_err());
    w.advance(YEAR * 3 + 5);
    let reload = World::from_checkpoint(&w.checkpoint().unwrap(), &w.replay()).unwrap();
    assert_eq!(reload, w);
    assert_eq!(World::from_replay(w.replay()).unwrap(), w);
    // What is left can still fall in on itself.
    w.apply(Command::Collapse).unwrap();
    assert_eq!(w.star_age().unwrap().stage, Stage::Hole);
    let mut challenge = World::new(Config::default()).unwrap();
    assert!(challenge.apply(Command::Explode).is_err());
}
#[test]
fn no_life_outlasts_an_explosion() {
    let mut w = system(&[(1.1, Kind::Rocky)]);
    w.advance(YEAR * 6);
    assert_eq!(w.life.len(), 1);
    w.apply(Command::Explode).unwrap();
    assert!(w.events.last().unwrap().text.contains("all life"));
    w.advance(YEAR);
    assert!(w.life.is_empty());
}
