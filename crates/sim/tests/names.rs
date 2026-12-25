//! Names a player gives travel with the record and change nothing else.
use celestial_sim::*;

fn world() -> World {
    let mut w = World::new(Config {
        mission: None,
        ..Config::default()
    })
    .unwrap();
    w.apply(Command::LaunchMass {
        kind: Kind::Rocky,
        mass: 1.,
        radius: 1.,
        angle: 0.,
        speed: 1.,
    })
    .unwrap();
    w
}
fn rename(w: &mut World, id: u32, name: &str) -> Result<(), SimError> {
    w.apply(Command::Rename {
        id,
        name: name.into(),
    })
}
#[test]
fn a_name_survives_replays_and_checkpoints_and_leaves_motion_alone() {
    let (mut named, mut plain) = (world(), world());
    named.advance(100);
    plain.advance(100);
    rename(&mut named, 1, "Tante Élise 2").unwrap();
    named.advance(900);
    plain.advance(900);
    assert_eq!(named.bodies, plain.bodies);
    assert_eq!(named.held_ticks, plain.held_ticks);
    assert_eq!(named.names[0].name, "Tante Élise 2");
    let again = World::from_replay(named.replay()).unwrap();
    assert_eq!(again.names, named.names);
    rename(&mut named, 1, "Nova").unwrap();
    assert_eq!(named.names.len(), 1);
    rename(&mut named, 1, "").unwrap();
    assert!(named.names.is_empty());
    named.undo().unwrap();
    assert_eq!(named.names[0].name, "Nova");
}
#[test]
fn only_worlds_that_exist_and_plain_names_are_accepted() {
    let mut w = world();
    for name in ["<b>", " x", "a\nb", "123456789012345678901"] {
        assert!(rename(&mut w, 1, name).is_err(), "{name}");
    }
    assert!(rename(&mut w, 0, "Sol").is_err());
    assert!(rename(&mut w, 9, "Ghost").is_err());
    assert_eq!(w.commands.len(), 1);
}
