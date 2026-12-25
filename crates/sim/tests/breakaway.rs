//! Every breakaway can be won with as few burns as its medal asks for, and none of them
//! wins itself.
use celestial_sim::breakaway::*;
use celestial_sim::*;

fn start(number: u32) -> World {
    World::new(Config {
        mission: None,
        contract: Some(number),
        ..Config::default()
    })
    .unwrap()
}
const BOOST: Command = Command::Nudge {
    id: 1,
    tangential: 0.1,
    radial: 0.,
};
/// When to boost, in ticks.
const WAYS_OUT: [&[u32]; COUNT as usize] = [
    &[520],
    &[432, 432],
    &[400],
    &[360, 404, 412],
    &[1640],
    &[416],
    &[560],
    &[416],
    &[380, 380, 380, 380],
    &[1528],
    &[488],
    &[488],
];

#[test]
fn every_probe_can_get_away_with_every_medal() {
    for (number, burns) in (FIRST..).zip(WAYS_OUT) {
        let mut w = start(number);
        for &tick in burns {
            w.advance(tick - w.tick as u32);
            w.apply(BOOST).unwrap();
        }
        w.advance(512 * 6);
        let name = w.contract().unwrap().definition().name;
        assert!(w.completed, "{number} {name}");
        let medals = w.assessment(&w.status()).mastery;
        assert_eq!(medals.len(), 3);
        for medal in medals {
            assert!(
                medal.earned,
                "{number} {name}: {} at {:.2}",
                medal.label,
                w.completed_tick as f64 / 512.
            );
        }
        assert_eq!(World::from_replay(w.replay()).unwrap(), w);
    }
}
#[test]
fn the_hole_holds_on_to_a_probe_that_does_nothing() {
    for number in FIRST..=LAST {
        let mut w = start(number);
        assert_eq!(w.star_age().unwrap().stage, aging::Stage::Hole);
        w.advance(512 * 12);
        assert!(!w.completed, "{number}");
        assert!(w.bodies.iter().any(|b| b.id == 1), "{number}");
    }
}
#[test]
fn burning_far_out_is_a_waste_and_nothing_else_can_be_launched() {
    let mut w = start(FIRST);
    w.apply(BOOST).unwrap();
    w.advance(512 * 6);
    assert!(!w.completed, "the same burn wins at the lowest point");
    for command in [
        Command::Launch {
            kind: Kind::Rocky,
            radius: 1.,
            angle: 0.,
            speed: 1.,
        },
        Command::LaunchMoon {
            parent: 1,
            kind: Kind::Rocky,
            mass: 0.01,
            distance: 0.001,
            angle: 0.,
            speed: 1.,
        },
        Command::Collapse,
    ] {
        assert!(w.apply(command).is_err());
    }
    assert_eq!(World::from_replay(w.replay()).unwrap(), w);
}
