use serde::{Deserialize, Serialize};

/// Official pricing refresh response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingRefreshResponse {
    /// Catalog version field on official pricing refresh response.
    #[serde(rename = "catalogVersion")]
    pub catalog_version: String,

    /// Changed field on official pricing refresh response.
    pub changed: bool,

    /// Deprecated price setting count field on official pricing refresh response.
    #[serde(rename = "deprecatedPriceSettingCount")]
    pub deprecated_price_setting_count: i64,

    /// Mode field on official pricing refresh response.
    pub mode: String,

    /// Model count field on official pricing refresh response.
    #[serde(rename = "modelCount")]
    pub model_count: i64,

    /// Price book count field on official pricing refresh response.
    #[serde(rename = "priceBookCount")]
    pub price_book_count: i64,

    /// Price count field on official pricing refresh response.
    #[serde(rename = "priceCount")]
    pub price_count: i64,

    /// Rate count field on official pricing refresh response.
    #[serde(rename = "rateCount")]
    pub rate_count: i64,

    /// Removed price setting count field on official pricing refresh response.
    #[serde(rename = "removedPriceSettingCount")]
    pub removed_price_setting_count: i64,

    /// Restored price setting count field on official pricing refresh response.
    #[serde(rename = "restoredPriceSettingCount")]
    pub restored_price_setting_count: i64,

    /// Snapshot id field on official pricing refresh response.
    #[serde(rename = "snapshotId")]
    pub snapshot_id: String,

    /// Source field on official pricing refresh response.
    pub source: String,

    /// Sync run id field on official pricing refresh response.
    #[serde(rename = "syncRunId")]
    pub sync_run_id: String,

    /// Synced field on official pricing refresh response.
    pub synced: bool,

    /// Vendor count field on official pricing refresh response.
    #[serde(rename = "vendorCount")]
    pub vendor_count: i64,
}
