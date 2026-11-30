use serde::{Deserialize, Serialize};

/// Number of enabled items per capability type; useful for the list badges without walking the item array.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionCapabilityCounts {
    /// Agent field on ai collection capability counts.
    pub agent: String,

    /// Mcp field on ai collection capability counts.
    pub mcp: String,

    /// Plugin field on ai collection capability counts.
    pub plugin: String,

    /// Skill field on ai collection capability counts.
    pub skill: String,
}
