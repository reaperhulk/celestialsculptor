//! What is left of a moon that fell onto its own planet: a ring that spreads, shines
//! and slowly rains down. The engine only remembers it. Every gram has already joined
//! the planet, so a ring never pulls on anything.
use crate::*;

/// How long a ring lasts, in ticks.
pub const LASTS: u64 = 120 * 512;
/// A body heavier than this share of its host strikes a blow no ring survives.
const HEAVY: f64 = 0.25;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Ring {
    pub id: u32,
    /// When the last moon fell.
    pub since: u64,
    /// What fell, in solar masses.
    pub mass: f64,
    /// How much of it was ice, 0 to 1.
    pub ice: f64,
}
impl Ring {
    pub fn valid(&self, tick: u64) -> bool {
        self.id != 0
            && self.since <= tick
            && self.mass.is_finite()
            && self.mass > 0.
            && (0. ..=1.).contains(&self.ice)
    }
}
impl World {
    /// `fallen` has just merged into world `host`, which weighed `before`.
    pub(crate) fn wreathe(&mut self, host: u32, before: f64, fallen: &Body) {
        self.rings.retain(|r| r.id != fallen.id);
        if fallen.mass > before * HEAVY {
            self.rings.retain(|r| r.id != host);
            return;
        }
        if host == 0 || fallen.parent != Some(host) || fallen.kind == Kind::Dust {
            return;
        }
        let old = self
            .rings
            .iter()
            .position(|r| r.id == host)
            .map(|at| self.rings.remove(at));
        let (mass, ice) = old.map_or((0., 0.), |r| (r.mass, r.ice * r.mass));
        let total = mass + fallen.mass;
        self.rings.push(Ring {
            id: host,
            since: self.tick,
            mass: total,
            ice: ((ice + fallen.material.ice) / total).clamp(0., 1.),
        });
        self.rings.sort_by_key(|r| r.id);
        self.emit(
            EventKind::Ring,
            host,
            if old.is_some() {
                format!("Another moon falls, and the ring of World {host} shines again")
            } else {
                format!("A moon falls to pieces, and World {host} wears a ring")
            },
        );
    }
    pub(crate) fn fade_rings(&mut self) {
        if self.rings.is_empty() || !self.tick.is_multiple_of(64) {
            return;
        }
        let tick = self.tick;
        let bodies = &self.bodies;
        self.rings
            .retain(|r| tick - r.since < LASTS && bodies.iter().any(|b| b.id == r.id));
    }
}
