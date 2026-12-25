use celestial_sim::*;
#[test]
fn challenge_feedback_distinguishes_recovery_and_awards_mastery_from_real_outcomes() {
    for scenario in scenarios::campaign()
        .into_iter()
        .filter(|s| [Some(4), Some(6), Some(8)].contains(&s.replay.config.mission))
    {
        let w = scenario.run().unwrap();
        let assessment = w.assessment(&w.status());
        assert!(!assessment.message.is_empty());
        assert_eq!(assessment.mastery.len(), 3);
        if !w.completed {
            assert!(assessment.mastery.iter().all(|m| !m.earned));
        }
        if scenario.name == "4-garden-swallowed" {
            assert_eq!(assessment.phase, "recover");
        }
        if scenario.name == "6-second-flyby" {
            assert!(assessment.mastery.iter().all(|m| m.earned));
        }
        if scenario.name == "8-lighter-resonance" {
            assert!(
                assessment
                    .mastery
                    .iter()
                    .find(|m| m.code == "economy")
                    .unwrap()
                    .earned
            );
        }
    }
}
#[test]
fn resonance_feedback_tolerates_a_body_removed_between_observations() {
    let scenario = scenarios::campaign()
        .into_iter()
        .find(|s| s.name == "8-resonant-giants")
        .unwrap();
    let mut w = scenario.run().unwrap();
    w.completed = false;
    w.bodies.pop();
    let _ = w.assessment(&w.status());
}
#[test]
fn every_medal_of_every_challenge_is_won_by_an_authored_replay() {
    let mut won = std::collections::BTreeSet::new();
    for scenario in scenarios::campaign().iter().filter(|s| s.completed) {
        let mut w = scenario.run().unwrap();
        let mission = w.config.mission.unwrap();
        let earned = |w: &World| {
            w.assessment(&w.status())
                .mastery
                .iter()
                .filter(|m| m.earned)
                .map(|m| (mission, m.code))
                .collect::<Vec<_>>()
        };
        let medals = earned(&w);
        // Watching on after a win never takes a medal away.
        w.advance(512);
        assert_eq!(earned(&w), medals);
        won.extend(medals);
    }
    for mission in 0..MISSIONS.len() {
        for code in ["economy", "restraint", "swift"] {
            assert!(
                won.contains(&(mission, code)),
                "{mission}:{code} is unproven"
            );
        }
    }
}
