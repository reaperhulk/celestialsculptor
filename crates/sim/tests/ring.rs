//! Rings: what a fallen moon leaves behind, and only for show.
use celestial_sim::*;

fn hosted(kind: Kind, mass: f64, moon_mass: f64, moon_speed: f64) -> World {
    let mut w = World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap();
    w.apply(Command::LaunchMass {
        kind,
        mass,
        radius: 2.,
        angle: 0.,
        speed: 1.,
    })
    .unwrap();
    w.apply(Command::LaunchMoon {
        parent: 1,
        kind: Kind::Ice,
        mass: moon_mass,
        distance: if kind == Kind::Giant { 0.05 } else { 0.008 },
        angle: 0.,
        speed: moon_speed,
    })
    .unwrap();
    w
}
fn told(w: &World) -> usize {
    w.events
        .iter()
        .filter(|e| e.kind == EventKind::Ring)
        .count()
}
#[test]
fn a_fallen_moon_becomes_a_ring_that_fades() {
    for (kind, mass) in [(Kind::Giant, 318.), (Kind::Rocky, 2.)] {
        let mut w = hosted(kind, mass, 0.05, 0.3);
        w.advance(512);
        assert_eq!(w.bodies.len(), 2, "{kind:?}: the moon fell");
        assert_eq!(w.rings.len(), 1);
        assert_eq!(w.rings[0].id, 1);
        assert!(w.rings[0].ice > 0.3 && w.rings[0].valid(w.tick));
        assert_eq!(told(&w), 1);
        w.advance(512 * 130);
        assert!(w.rings.is_empty(), "and in the end it rains down");
    }
}
#[test]
fn a_calm_moon_leaves_none_and_a_heavy_strike_scatters_one() {
    let mut calm = hosted(Kind::Giant, 318., 0.05, 1.);
    calm.advance(512 * 3);
    assert!(calm.rings.is_empty());
    let mut struck = hosted(Kind::Rocky, 2., 0.05, 0.3);
    struck.advance(512);
    assert_eq!(struck.rings.len(), 1);
    // Something nearly as heavy closes in from just outside.
    struck
        .apply(Command::LaunchMass {
            kind: Kind::Rocky,
            mass: 1.8,
            radius: 3.,
            angle: 0.,
            speed: 1.,
        })
        .unwrap();
    struck.bodies[2].pos = struck.bodies[1].pos.plus(V2::new(0.02, 0.));
    struck.bodies[2].vel = struck.bodies[1].vel.minus(V2::new(0.5, 0.));
    while struck.collisions + struck.disruptions < 2 && struck.tick < 512 * 10 {
        struck.advance(64);
    }
    assert_eq!(struck.collisions + struck.disruptions, 2);
    assert!(struck.rings.is_empty());
}
#[test]
fn a_ring_survives_a_checkpoint_and_pulls_on_nothing() {
    let mut w = hosted(Kind::Giant, 318., 0.05, 0.3);
    w.advance(512);
    let text = serde_json::to_string(&w).unwrap();
    assert!(text.contains("\"rings\":[{\"id\":1"));
    let mut bare = w.clone();
    bare.rings.clear();
    w.advance(512 * 5);
    bare.advance(512 * 5);
    assert_eq!(w.bodies, bare.bodies);
}
