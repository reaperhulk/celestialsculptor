//! Names the player has given to worlds. They are part of the record, so saves, links and
//! branches keep them, and they never touch the motion.
use crate::*;

/// Characters a name may have, and how many worlds may carry one.
pub const NAME_LENGTH: usize = 20;
const NAME_LIMIT: usize = 256;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Name {
    pub id: u32,
    pub name: String,
}
impl Name {
    /// Letters of any script and digits, with spaces, hyphens and apostrophes inside.
    pub fn valid(&self) -> bool {
        self.id != 0
            && !self.name.is_empty()
            && self.name.trim() == self.name
            && self.name.chars().count() <= NAME_LENGTH
            && self.name.chars().all(plain)
    }
}

/// ASCII letters and digits and what joins them, or anything past Latin punctuation that is
/// not a mark of layout. The page is stricter; Unicode's own tables would weigh too much here.
fn plain(c: char) -> bool {
    c.is_ascii_alphanumeric()
        || matches!(c, ' ' | '-' | '\'')
        || (('\u{c0}'..'\u{e000}').contains(&c)
            && !matches!(c, '\u{2000}'..='\u{2bff}' | '\u{3000}'..='\u{3004}'))
}

impl World {
    pub(crate) fn names_valid(&self) -> bool {
        self.names.len() <= NAME_LIMIT && self.names.iter().all(Name::valid)
    }
    /// Gives a world a name; an empty one gives its first name back.
    pub(crate) fn apply_rename(&mut self, id: u32, name: String) -> Result<(), SimError> {
        if id == 0 || !self.bodies.iter().any(|b| b.id == id) {
            return Err(SimError::Invalid("Choose a world to name".into()));
        }
        let entry = Name { id, name };
        if !entry.name.is_empty() && !entry.valid() {
            return Err(SimError::Invalid(
                "Use up to 20 letters, digits, spaces, hyphens or apostrophes".into(),
            ));
        }
        let place = self.names.iter().position(|n| n.id == id);
        if place.is_none() && self.names.len() >= NAME_LIMIT {
            return Err(SimError::Capacity("Name up to 256 worlds".into()));
        }
        match (place, entry.name.is_empty()) {
            (Some(at), true) => {
                self.names.remove(at);
            }
            (Some(at), false) => self.names[at] = entry,
            (None, false) => self.names.push(entry),
            (None, true) => {}
        }
        Ok(())
    }
}
