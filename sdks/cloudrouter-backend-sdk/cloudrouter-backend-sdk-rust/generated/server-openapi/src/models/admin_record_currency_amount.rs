use serde::{Deserialize, Serialize};

/// Currency-scoped admin record cost total.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRecordCurrencyAmount {
    /// Total customer charge in the currency minor-unit decimal representation.
    pub amount: String,

    /// ISO currency code.
    pub currency: String,
}
