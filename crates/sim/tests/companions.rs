//! Companion stars: brown and red dwarfs that share the system with its star.
use celestial_sim::*;

fn sandbox() -> World {
    World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap()
}
fn place(w: &mut World, kind: Kind, mass: f64, radius: f64, angle: f64, speed: f64) {
    w.apply(Command::LaunchMass {
        kind,
        mass,
        radius,
        angle,
        speed,
    })
    .unwrap();
}
fn centre(w: &World) -> (V2, V2) {
    let mass: f64 = w.bodies.iter().map(|b| b.mass).sum();
    let sum = |f: fn(&Body) -> V2| {
        w.bodies
            .iter()
            .fold(V2::default(), |t, b| t.plus(f(b).scale(b.mass / mass)))
    };
    (sum(|b| b.pos), sum(|b| b.vel))
}
#[test]
fn two_stars_circle_a_centre_that_stands_still() {
    let mut w = sandbox();
    place(&mut w, Kind::Dwarf, 100_000., 4., 0., 1.);
    let before = centre(&w);
    let energy = w.energy();
    assert!(before.1.norm() < 1e-14);
    w.advance(512 * 20);
    let after = centre(&w);
    assert!(after.0.minus(before.0).norm() < 1e-9);
    assert!(((w.energy() - energy) / energy).abs() < 1e-6);
    let pair = w.orbit(&w.bodies[1]);
    assert!(pair.calm && pair.eccentricity < 0.01 && !pair.habitable);
    assert!(w.bodies[0].vel.norm() > 0.1);
    assert_eq!((w.status().planets, w.status().giants), (0, 0));
}
#[test]
fn a_garden_keeps_its_calm_orbit_beside_a_distant_companion() {
    let mut w = sandbox();
    place(&mut w, Kind::Dwarf, 30_000., 5., 0., 1.);
    place(&mut w, Kind::Rocky, 1., 1., 1., 1.);
    w.advance(512 * 40);
    let garden = w.bodies.iter().find(|b| b.id == 2).unwrap();
    assert!(w.orbit(garden).habitable);
}
#[test]
fn a_world_can_circle_both_stars() {
    let mut w = sandbox();
    place(&mut w, Kind::Dwarf, 100_000., 0.35, 0., 1.);
    place(&mut w, Kind::Rocky, 1., 1.35, 2., 1.);
    let start = w.orbit(&w.bodies[2]);
    assert!((start.period_years.unwrap() - 1.35_f64.powf(1.5) / 1.3_f64.sqrt()).abs() < 0.12);
    for _ in 0..40 {
        w.advance(512);
        let world = w.bodies.iter().find(|b| b.id == 2).unwrap();
        let orbit = w.orbit(world);
        assert!(orbit.calm, "e {}", orbit.eccentricity);
        assert!(orbit.apoapsis < 1.9);
    }
    assert_eq!(w.absorbed + w.collisions, 0);
}
#[test]
fn piling_giants_together_lights_a_brown_dwarf() {
    let mut w = sandbox();
    for k in 0..5 {
        place(&mut w, Kind::Giant, 1000., 3. + 0.02 * k as f64, 0., 1.);
    }
    w.advance(64);
    assert_eq!(w.bodies.len(), 2);
    assert_eq!(w.bodies[1].kind, Kind::Dwarf);
}
#[test]
fn companions_belong_to_the_open_sandbox_alone() {
    for (mission, contract) in [(Some(8), None), (Some(15), None), (None, Some(3))] {
        let w = World::new(Config {
            mission,
            contract,
            ..Config::default()
        })
        .unwrap();
        assert!(!w.allowed(Kind::Dwarf));
        assert!(w.allowed(Kind::Giant));
    }
    let mut w = sandbox();
    for mass in [3_999., 100_001.] {
        assert!(w
            .apply(Command::LaunchMass {
                kind: Kind::Dwarf,
                mass,
                radius: 3.,
                angle: 0.,
                speed: 1.,
            })
            .is_err());
    }
}
#[test]
fn a_debris_disk_beside_a_companion_keeps_its_books() {
    let mut w = sandbox();
    place(&mut w, Kind::Dwarf, 60_000., 4.5, 0., 1.);
    // Enough fragments for the near/far split, which rests on a dominant star.
    for ring in 0..12 {
        w.apply(Command::SeedDisk {
            radius: 0.8 + 0.07 * ring as f64,
            spread: 0.05,
            count: 40,
            disorder: 0.05,
        })
        .unwrap();
    }
    let before = w.balances();
    w.advance(512);
    let after = w.balances();
    assert!(((after.energy_balance - before.energy_balance) / before.energy_balance).abs() < 1e-6);
    assert!(after.momentum.minus(before.momentum).norm() < 1e-12);
    assert!((after.angular_momentum - before.angular_momentum).abs() < 1e-10);
    let saved = serde_json::to_string(&w.replay()).unwrap();
    let mut again = World::from_replay(serde_json::from_str(&saved).unwrap()).unwrap();
    again.advance((w.tick - again.tick) as u32);
    assert_eq!(again.bodies, w.bodies);
}
