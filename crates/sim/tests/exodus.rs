//! Exodus: idle worlds burn, and a careful hand can win every one.
use celestial_sim::exodus::{COUNT, FIRST};
use celestial_sim::*;

fn start(number: u32) -> World {
    World::new(Config {
        mission: None,
        contract: Some(number),
        ..Config::default()
    })
    .unwrap()
}
/// Raises the low side of the orbit whenever the band's inner edge comes near it: a
/// boost at the far point, or anywhere while the path is still round.
fn carry(number: u32, margin: f64, strength: f64) -> World {
    let mut w = start(number);
    while !w.completed && w.tick < 512 * 21 {
        if let Some(body) = w.bodies.iter().find(|b| b.id == 1) {
            let orbit = w.orbit(body);
            let far = orbit.distance > 0.96 * orbit.apoapsis || orbit.eccentricity < 0.06;
            if orbit.periapsis < w.zone().0 * margin && far {
                let _ = w.apply(Command::Nudge {
                    id: 1,
                    tangential: strength,
                    radial: 0.,
                });
            }
        }
        w.advance(32);
    }
    w
}
#[test]
fn every_exodus_is_lost_by_waiting_and_won_with_care() {
    let runs: Vec<_> = (FIRST..FIRST + COUNT)
        .map(|number| {
            std::thread::spawn(move || {
                let mut idle = start(number);
                idle.advance(512 * 21);
                assert!(!idle.completed, "{number} wins itself");
                let won: Vec<_> = [1., 1.05, 1.1, 1.15]
                    .into_iter()
                    .map(|margin| carry(number, margin, 0.1))
                    .filter(|w| w.completed)
                    .collect();
                assert!(won.len() > 1, "{number} is too tight");
                let best = won.iter().min_by_key(|w| w.commands.len()).unwrap();
                assert_eq!(World::from_replay(best.replay()).unwrap(), *best);
                let medals = best.assessment(&best.status()).mastery;
                assert!(medals.iter().all(|m| m.earned), "{number} {medals:?}");
            })
        })
        .collect();
    for run in runs {
        run.join().unwrap();
    }
}
#[test]
fn an_exodus_reloads_mid_flight_and_ends_with_its_world() {
    let mut w = carry(FIRST, 1.1, 0.1);
    assert_eq!(w.tick, 512 * 20);
    w = World::from_session(&w.session_checkpoint().unwrap(), &w.replay()).unwrap();
    assert!(w.completed && w.star_age().is_some());
    let mut lost = start(FIRST);
    lost.advance(512 * 19);
    assert!(!lost.status().condition);
}
