//! Grand tours: every one can be flown, and only by flying it.
use celestial_sim::tour::{COUNT, FIRST, PROBE, REACH};
use celestial_sim::*;

fn start(number: u32) -> World {
    World::new(Config {
        mission: None,
        contract: Some(number),
        ..Config::default()
    })
    .unwrap()
}
fn launch(speed: f64, radial: f64) -> Command {
    Command::LaunchVector {
        kind: Kind::Ice,
        mass: PROBE,
        radius: 1.,
        angle: 0.,
        speed,
        radial,
    }
}
/// A launch, then burns: the tick of each, and its parts along and out from the orbit.
type Flight = &'static [(u64, f64, f64)];
const FLIGHTS: [Flight; COUNT as usize] = [
    &[(0, 1.09, -0.07)],
    &[(128, 0.83, 0.27)],
    &[(0, 1.23, -0.37)],
    &[(0, 0.97, 0.75)],
    &[(384, 0.74, 0.65)],
    &[(128, 0.97, 0.46), (400, 0.1, 0.)],
    &[(256, 1.16, 0.26), (1071, 0.1, 0.)],
    &[(128, 0.65, -0.09), (525, 0.1, 0.), (1361, 0.02, 0.)],
    &[(640, 1.12, -0.6), (1436, -0.1, 0.)],
    &[(640, 0.65, -0.08)],
    &[(1280, 0.92, 0.79), (2662, 0.1, 0.), (4113, 0., -0.1)],
    &[(1152, 0.94, 0.81)],
    &[(512, 0.95, 0.56), (3318, 0., -0.1), (4402, 0.1, 0.)],
    &[(0, 0.47, 0.44), (879, 0., -0.02), (1658, 0., 0.1)],
    &[
        (256, 1.09, 0.09),
        (820, 0.1, 0.),
        (2012, -0.1, 0.),
        (5324, 0.1, 0.),
    ],
    &[
        (640, 0.84, 0.57),
        (3303, 0.1, 0.),
        (3525, 0.1, 0.),
        (4398, 0., -0.1),
    ],
];
fn fly(number: u32) -> World {
    let mut w = start(number);
    let probe = w.bodies.len() as u32;
    for (i, &(tick, along, out)) in FLIGHTS[(number - FIRST) as usize].iter().enumerate() {
        w.advance((tick - w.tick) as u32);
        w.apply(if i == 0 {
            launch(along, out)
        } else {
            Command::Nudge {
                id: probe,
                tangential: along,
                radial: out,
            }
        })
        .unwrap();
    }
    while !w.completed && w.tick < 512 * 20 {
        w.advance(1);
    }
    w
}
#[test]
fn every_tour_is_flown_with_every_medal() {
    let runs: Vec<_> = (FIRST..FIRST + COUNT)
        .map(|number| {
            std::thread::spawn(move || {
                let w = fly(number);
                assert!(w.completed, "{number}: saw {:?}", w.visited);
                let medals = w.assessment(&w.status()).mastery;
                assert!(medals.iter().all(|m| m.earned), "{number} {medals:?}");
                assert_eq!(World::from_replay(w.replay()).unwrap(), w);
                let cards = w
                    .events
                    .iter()
                    .filter(|e| e.kind == EventKind::Postcard)
                    .count();
                assert_eq!(cards, w.visited.len());
            })
        })
        .collect();
    for run in runs {
        run.join().unwrap();
    }
}
#[test]
fn worlds_on_a_tour_keep_calm_and_wait_to_be_visited() {
    for number in FIRST..FIRST + COUNT {
        let mut w = start(number);
        let count = w.bodies.len();
        w.advance(512 * 15);
        assert_eq!(w.bodies.len(), count);
        assert!(w.visited.is_empty() && !w.completed);
        for body in &w.bodies[1..] {
            let orbit = w.orbit(body);
            assert!(orbit.calm && orbit.eccentricity < 0.15, "{number}");
        }
    }
}
#[test]
fn probes_leave_from_home_and_cost_one_matter() {
    let mut w = start(FIRST);
    w.advance(200);
    w.apply(launch(1.2, 0.)).unwrap();
    let (home, probe) = (&w.bodies[1], w.bodies.last().unwrap());
    assert!(probe.pos.minus(home.pos).norm() < 0.021);
    assert_eq!(w.spent, 1.);
    // Neither a stronger launcher nor another kind of world is on offer.
    assert!(w.apply(launch(1.5, 0.)).is_err());
    let rock = Command::Launch {
        kind: Kind::Rocky,
        radius: 1.6,
        angle: 1.,
        speed: 1.,
    };
    assert!(w.apply(rock).is_err());
    for _ in 0..3 {
        w.advance(20);
        w.apply(launch(1.2, 0.)).unwrap();
    }
    assert!(w.apply(launch(1.2, 0.)).is_err(), "the matter is gone");
}
#[test]
fn a_forecast_measures_each_pass_as_it_will_happen() {
    let number = FIRST + 4;
    let &(tick, along, out) = &FLIGHTS[4][0];
    let mut w = start(number);
    w.advance(tick as u32);
    let ahead = w.forecast(launch(along, out)).unwrap();
    assert_eq!(ahead.approaches.len(), 2);
    assert!(ahead.approaches.iter().all(|a| a.distance < REACH));
    w.apply(launch(along, out)).unwrap();
    let last = ahead.approaches.iter().map(|a| a.years).fold(0., f64::max);
    w.advance((last * 512.).round() as u32);
    assert!(w.completed);
}
#[test]
fn a_tour_reloads_mid_flight() {
    let mut w = start(FIRST + 4);
    w.advance(384);
    w.apply(launch(0.74, 0.65)).unwrap();
    while w.visited.is_empty() {
        w.advance(1);
    }
    let mut again = World::from_session(&w.session_checkpoint().unwrap(), &w.replay()).unwrap();
    assert_eq!(again.visited, w.visited);
    again.advance(512 * 3);
    assert!(again.completed);
}
