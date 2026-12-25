use celestial_sim::*;
#[test]
fn sandbox_recipes_exhibit_their_advertised_outcomes() {
    let recipes: Vec<serde_json::Value> =
        serde_json::from_str(include_str!("../../../web/recipes.json")).unwrap();
    assert_eq!(recipes.len(), 18);
    for recipe in recipes {
        let config: Config = serde_json::from_value(recipe["config"].clone()).unwrap();
        assert_eq!(config.mission, None);
        let mut w = World::from_replay(Replay {
            version: recipe["version"].as_u64().unwrap() as u32,
            physics: checkpoint::physics_id(),
            config,
            commands: vec![],
            end_tick: 0,
        })
        .unwrap();
        for value in recipe["commands"].as_array().unwrap() {
            w.apply(serde_json::from_value(value.clone()).unwrap())
                .unwrap();
        }
        w.advance(
            if ["second-sun", "two-sunsets"].contains(&recipe["id"].as_str().unwrap()) {
                512 * 60
            } else if recipe["id"] == "last-days" {
                512 * 19
            } else if recipe["id"] == "resonance-capture" {
                512 * 80
            } else if ["resonant-moons", "fire-and-water"].contains(&recipe["id"].as_str().unwrap())
            {
                512 * 40
            } else if recipe["id"] == "resonant-pair" {
                512 * 30
            } else {
                2048
            },
        );
        assert!(w.energy().is_finite());
        assert!(!w.completed);
        match recipe["id"].as_str().unwrap() {
            "home" => {
                assert_eq!(w.status().planets, 5);
                assert_eq!(w.status().giants, 1);
                assert_eq!(w.status().moons, 1);
                assert!(w.status().habitable >= 1);
                assert_eq!(w.collisions + w.absorbed + w.ejections, 0);
            }
            "last-days" => {
                // Mercury is gone, and an ocean opens on the moon beside Jupiter.
                assert!(w.absorbed >= 1 && !w.bodies.iter().any(|b| b.id == 1));
                let europa = w.bodies.iter().find(|b| b.kind == Kind::Ice).unwrap();
                assert!(w.moon_orbit(europa).unwrap().habitable);
                w.advance(512 * 12);
                assert_eq!(w.star_age().unwrap().stage, aging::Stage::Dwarf);
                assert!(w.bodies.iter().any(|b| b.kind == Kind::Giant));
            }
            "blown-apart" => {
                assert_eq!((w.absorbed, w.collisions), (0, 0));
                assert_eq!(w.star_age().unwrap().stage, aging::Stage::Pulsar);
                let held = w.bodies[1..].iter().filter(|b| w.orbit(b).bound).count();
                assert_eq!(held, 1);
            }
            "into-the-dark" => {
                assert_eq!((w.absorbed, w.collisions, w.ejections), (4, 0, 0));
                assert_eq!(w.status().planets, 5);
                assert_eq!(w.star_age().unwrap().stage, aging::Stage::Hole);
            }
            "second-sun" => {
                assert_eq!(w.status().moons, 2);
                assert!(w.status().habitable >= 1);
                assert_eq!(w.collisions + w.absorbed + w.ejections, 0);
            }
            "two-sunsets" => {
                assert_eq!((w.status().planets, w.status().calm), (3, 3));
                assert!(w.status().habitable >= 1);
                assert_eq!(w.collisions + w.absorbed + w.ejections, 0);
            }
            "quiet-garden" => {
                assert_eq!(w.status().calm, 3);
                assert_eq!(w.status().habitable, 1);
            }
            "crowded-nursery" => assert!(w.collisions > 0),
            "giant-shepherd" => {
                assert_eq!(w.status().calm, 5);
                assert_eq!(w.status().giants, 1);
            }
            "wanderer" => assert_eq!(w.ejections, 1),
            "gravity-assist" => assert_eq!(w.assisted_ejections, 1),
            "opposing-worlds" => assert!(w.disruptions > 0 && w.absorbed > 0),
            "glancing-worlds" => assert!(w.grazes > 0),
            "moon-family" => assert!(w.status().moons >= 2),
            "fire-and-water" => {
                // Both moons keep their stretched paths, which is what keeps them hot.
                assert_eq!(w.status().moons, 2);
                assert!(w.status().habitable >= 1);
                for moon in w.bodies.iter().filter(|b| b.parent == Some(1)) {
                    assert!(w.moon_orbit(moon).unwrap().eccentricity > 0.05);
                }
            }
            "resonant-moons" => {
                assert_eq!(w.status().moons, 2);
                assert!(w
                    .resonances
                    .iter()
                    .any(|r| r.inner == 2 && r.outer == 3 && r.librating));
            }
            "resonant-pair" | "resonance-capture" => {
                assert!(w.resonances.iter().any(|r| r.librating))
            }
            _ => panic!("recipe missing an outcome check"),
        }
        assert_eq!(w, World::from_replay(w.replay()).unwrap());
    }
}
