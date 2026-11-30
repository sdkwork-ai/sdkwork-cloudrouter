use serde::{Deserialize, Serialize};

/// Payment provider mutation response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PaymentProviderMutationResponse {
    /// Provider field on payment provider mutation response.
    pub provider: std::collections::HashMap<String, String>,
}
