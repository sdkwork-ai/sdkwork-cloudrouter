use serde::{Deserialize, Serialize};

use crate::models::{MediaResource};

/// Runtime artifact item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RuntimeArtifactItem {
    /// Artifact type field on runtime artifact item.
    #[serde(rename = "artifactType")]
    pub artifact_type: String,

    /// Content text field on runtime artifact item.
    #[serde(rename = "contentText")]
    pub content_text: String,

    /// Created at field on runtime artifact item.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Id field on runtime artifact item.
    pub id: String,

    /// Invocation id field on runtime artifact item.
    #[serde(rename = "invocationId")]
    pub invocation_id: String,

    /// Mime type field on runtime artifact item.
    #[serde(rename = "mimeType")]
    pub mime_type: String,

    /// Name field on runtime artifact item.
    pub name: String,

    /// Resource field on runtime artifact item.
    pub resource: MediaResource,

    /// Sha 256 field on runtime artifact item.
    pub sha256: String,

    /// Size bytes field on runtime artifact item.
    #[serde(rename = "sizeBytes")]
    pub size_bytes: String,

    /// Storage key field on runtime artifact item.
    #[serde(rename = "storageKey")]
    pub storage_key: String,
}
