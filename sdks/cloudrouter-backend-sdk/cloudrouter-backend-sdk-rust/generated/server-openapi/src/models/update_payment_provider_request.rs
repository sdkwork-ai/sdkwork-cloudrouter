use serde::{Deserialize, Serialize};

/// Update payment provider request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdatePaymentProviderRequest {
    /// Display name field on update payment provider request.
    #[serde(rename = "displayName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name: Option<String>,

    /// Display name i18n field on update payment provider request.
    #[serde(rename = "displayNameI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_i18n: Option<std::collections::HashMap<String, String>>,

    /// Reason field on update payment provider request.
    pub reason: String,

    /// Sort order field on update payment provider request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<String>,

    /// Status field on update payment provider request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
}
