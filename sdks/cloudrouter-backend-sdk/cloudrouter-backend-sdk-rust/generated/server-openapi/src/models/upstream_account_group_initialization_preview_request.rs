use serde::{Deserialize, Serialize};

/// Upstream account group initialization preview request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupInitializationPreviewRequest {
    /// Entries the operator already has. They are merged in, so models they removed stay removed and only unseen catalog models are added.
    #[serde(rename = "existingModels")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub existing_models: Option<Vec<serde_json::Value>>,

    /// Account-group type; candidate models are narrowed to this modality (llm lists only text models, mixed lists everything). Defaults to llm when absent.
    #[serde(rename = "groupType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_type: Option<String>,

    /// Vendors the operator selected. Their active catalog models are what the preview initializes.
    #[serde(rename = "vendorCodes")]
    pub vendor_codes: Vec<String>,
}
