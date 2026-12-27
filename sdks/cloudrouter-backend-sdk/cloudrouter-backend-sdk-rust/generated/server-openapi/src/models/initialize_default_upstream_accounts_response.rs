use serde::{Deserialize, Serialize};

use crate::models::{DefaultUpstreamAccountsInitialization};

/// Initialize default upstream accounts response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct InitializeDefaultUpstreamAccountsResponse {
    /// Item field on initialize default upstream accounts response.
    pub item: DefaultUpstreamAccountsInitialization,
}
