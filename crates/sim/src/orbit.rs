//! Osculating orbital elements, habitable zone and satellite membership tests.
use crate::*;
use std::f64::consts::TAU;

/// Unit vector for a polar angle. Shared by launches, moons and orbit fits.
pub(crate) fn direction(angle: f64) -> V2 {
    V2::new(libm::cos(angle), libm::sin(angle))
}

impl World {
    pub fn hill_radius(&self, body: &Body) -> f64 {
        self.orbit(body).periapsis * libm::cbrt(body.mass / (3.0 * self.bodies[0].mass))
    }
    pub fn moon_orbit(&self, body: &Body) -> Option<Orbit> {
        let id = body.parent?;
        let parent = self.bodies.iter().find(|b| b.id == id)?;
        let mut orbit = self.orbit_around(body, parent);
        {
            orbit.calm = orbit.bound
                && orbit.eccentricity < 0.25
                && orbit.periapsis > body.radius + parent.radius
                && orbit.apoapsis < self.hill_radius(parent) * 0.7;
            // A moon keeps its planet's climate: its own swings around the star are
            // small, but would show up as a wildly stretched path.
            let (inner, outer) = self.zone();
            let path = self.orbit(parent);
            orbit.habitable = orbit.calm
                && matches!(body.kind, Kind::Rocky | Kind::Ice)
                && path.bound
                && path.periapsis >= inner
                && path.apoapsis <= outer;
        }
        (orbit.bound && orbit.distance < self.hill_radius(parent)).then_some(orbit)
    }
    pub fn zone(&self) -> (f64, f64) {
        let scale = libm::pow(self.bodies[0].mass, 1.75) * self.glow();
        (0.85 * scale, 1.55 * scale)
    }
    /// Elements about the star, or about the star and any companion star well
    /// inside this orbit together.
    pub fn orbit(&self, body: &Body) -> Orbit {
        self.orbit_among(body, &self.companions(), self.zone())
    }
    /// `orbit` with the companions and the zone already known, for loops.
    pub fn orbit_among(&self, body: &Body, companions: &[&Body], zone: (f64, f64)) -> Orbit {
        match self.pair_around(body, companions) {
            Some(pair) => Self::orbit_in_zone(body, &pair, zone),
            None => Self::orbit_in_zone(body, &self.bodies[0], zone),
        }
    }
    /// Which way a body turns: positive when counterclockwise about the star, or
    /// about the pair it circles.
    pub(crate) fn turn(&self, body: &Body, companions: &[&Body]) -> f64 {
        let about = |p: &Body| body.pos.minus(p.pos).cross(body.vel.minus(p.vel));
        self.pair_around(body, companions)
            .map_or_else(|| about(&self.bodies[0]), |pair| about(&pair))
    }
    fn pair_around(&self, body: &Body, companions: &[&Body]) -> Option<Body> {
        if companions.is_empty() {
            return None;
        }
        let reach = body.pos.minus(self.bodies[0].pos).norm();
        self.pair_among(companions, reach, body.id)
    }
    /// Companion stars still in the system.
    pub fn companions(&self) -> Vec<&Body> {
        self.bodies
            .iter()
            .filter(|b| b.kind == Kind::Dwarf)
            .collect()
    }
    /// The star and every companion within half of `reach`, as one body at their
    /// barycentre. None while the star is alone there.
    fn pair_among(&self, companions: &[&Body], reach: f64, except: u32) -> Option<Body> {
        let mut pair = self.bodies[0].clone();
        for c in companions {
            if c.id == except || c.pos.minus(self.bodies[0].pos).norm() > reach * 0.5 {
                continue;
            }
            let mass = pair.mass + c.mass;
            let mix = |a: V2, b: V2| a.scale(pair.mass / mass).plus(b.scale(c.mass / mass));
            (pair.pos, pair.vel) = (mix(pair.pos, c.pos), mix(pair.vel, c.vel));
            pair.mass = mass;
        }
        (pair.mass > self.bodies[0].mass).then_some(pair)
    }
    pub(crate) fn pair_within(&self, radius: f64) -> Option<Body> {
        self.pair_among(&self.companions(), radius, u32::MAX)
    }
    pub(crate) fn primary_mass(&self, radius: f64) -> f64 {
        self.pair_within(radius)
            .map_or(self.bodies[0].mass, |pair| pair.mass)
    }
    /// A companion star is heavy enough to carry the whole system off. Watch from
    /// the frame where the centre of mass stands still: a uniform change of
    /// velocity, which no orbit can feel.
    pub(crate) fn hold_barycentre(&mut self) {
        let mut mass = 0.;
        let mut momentum = V2::default();
        for b in &self.bodies {
            mass += b.mass;
            momentum = momentum.plus(b.vel.scale(b.mass));
        }
        let drift = momentum.scale(1. / mass);
        for b in &mut self.bodies {
            b.vel = b.vel.minus(drift);
        }
    }
    pub(crate) fn orbit_around(&self, body: &Body, star: &Body) -> Orbit {
        Self::orbit_in_zone(body, star, self.zone())
    }
    /// Elements about `star` with the habitable zone already known, for loops
    /// over many bodies that would otherwise recompute it for each.
    pub(crate) fn orbit_in_zone(body: &Body, star: &Body, (inner, outer): (f64, f64)) -> Orbit {
        let r = body.pos.minus(star.pos);
        let v = body.vel.minus(star.vel);
        let distance = r.norm().max(1e-12);
        let mu = G * (star.mass + body.mass);
        let energy = v.norm2() / 2.0 - mu / distance;
        let bound = energy < 0.0;
        let eccentricity = (1.0 + 2.0 * energy * r.cross(v).powi(2) / mu.powi(2))
            .max(0.0)
            .sqrt();
        let axis = if bound { -mu / (2.0 * energy) } else { 1e12 };
        let periapsis = if bound {
            axis * (1.0 - eccentricity)
        } else {
            r.cross(v).powi(2) / (mu * (1.0 + eccentricity))
        };
        let apoapsis = if bound {
            axis * (1.0 + eccentricity)
        } else {
            1e12
        };
        let habitable = !matches!(body.kind, Kind::Giant | Kind::Dwarf)
            && body.kind != Kind::Dust
            && bound
            && periapsis >= inner
            && apoapsis <= outer
            && body.mass < 10.0 * EARTH;
        let e_vector = r
            .scale(v.norm2() / mu - 1.0 / distance)
            .minus(v.scale((r.x * v.x + r.y * v.y) / mu));
        Orbit {
            periapsis_angle: if eccentricity > 1e-8 {
                libm::atan2(e_vector.y, e_vector.x)
            } else {
                libm::atan2(r.y, r.x)
            },
            period_years: bound.then(|| TAU * (axis.powi(3) / mu).sqrt()),
            distance,
            eccentricity,
            bound,
            periapsis,
            apoapsis,
            habitable,
            calm: bound && eccentricity < 0.25 && periapsis > 0.18 && apoapsis < 7.0,
        }
    }
}
