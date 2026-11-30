use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// Create runtime artifact request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateRuntimeArtifactRequest {
    /// Artifact type field on create runtime artifact request.
    #[serde(rename = "artifactType")]
    pub artifact_type: String,

    /// Content json field on create runtime artifact request.
    #[serde(rename = "contentJson")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content_json: Option<std::collections::HashMap<String, String>>,

    /// Content text field on create runtime artifact request.
    #[serde(rename = "contentText")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content_text: Option<String>,

    /// Metadata field on create runtime artifact request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub metadata: Option<std::collections::HashMap<String, String>>,

    /// Mime type field on create runtime artifact request.
    #[serde(rename = "mimeType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mime_type: Option<String>,

    /// Name field on create runtime artifact request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// Resource field on create runtime artifact request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource: Option<MediaResource>,

    /// Sha 256 field on create runtime artifact request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,

    /// Size bytes field on create runtime artifact request.
    #[serde(rename = "sizeBytes")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<String>,

    /// Storage key field on create runtime artifact request.
    #[serde(rename = "storageKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub storage_key: Option<String>,
}
