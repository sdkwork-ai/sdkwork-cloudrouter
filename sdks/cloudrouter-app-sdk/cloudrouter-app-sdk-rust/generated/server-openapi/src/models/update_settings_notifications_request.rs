use serde::{Deserialize, Serialize};

/// Update settings notifications request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdateSettingsNotificationsRequest {
    /// Api monitor field on update settings notifications request.
    #[serde(rename = "apiMonitor")]
    pub api_monitor: bool,

    /// Bill reminder field on update settings notifications request.
    #[serde(rename = "billReminder")]
    pub bill_reminder: bool,

    /// Quota warning field on update settings notifications request.
    #[serde(rename = "quotaWarning")]
    pub quota_warning: bool,
}
