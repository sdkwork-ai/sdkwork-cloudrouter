use serde::{Deserialize, Serialize};

use crate::models::{DefaultUpstreamAccountInitializationItem};

/// Default upstream accounts initialization schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DefaultUpstreamAccountsInitialization {
    /// Accounts created field on default upstream accounts initialization.
    #[serde(rename = "accountsCreated")]
    pub accounts_created: i64,

    /// Accounts skipped field on default upstream accounts initialization.
    #[serde(rename = "accountsSkipped")]
    pub accounts_skipped: i64,

    /// Groups created field on default upstream accounts initialization.
    #[serde(rename = "groupsCreated")]
    pub groups_created: i64,

    /// Groups skipped field on default upstream accounts initialization.
    #[serde(rename = "groupsSkipped")]
    pub groups_skipped: i64,

    /// Items field on default upstream accounts initialization.
    pub items: Vec<DefaultUpstreamAccountInitializationItem>,

    /// Locale field on default upstream accounts initialization.
    pub locale: String,

    /// Suppliers created field on default upstream accounts initialization.
    #[serde(rename = "suppliersCreated")]
    pub suppliers_created: i64,

    /// Suppliers skipped field on default upstream accounts initialization.
    #[serde(rename = "suppliersSkipped")]
    pub suppliers_skipped: i64,

    /// Suppliers total field on default upstream accounts initialization.
    #[serde(rename = "suppliersTotal")]
    pub suppliers_total: i64,

    /// Suppliers updated field on default upstream accounts initialization.
    #[serde(rename = "suppliersUpdated")]
    pub suppliers_updated: i64,
}
