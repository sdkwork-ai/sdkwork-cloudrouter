use serde::{Deserialize, Serialize};

/// Llm protocol config schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct LlmProtocolConfig {
    /// Base url field on llm protocol config.
    #[serde(rename = "baseUrl")]
    pub base_url: String,

    /// Protocol code field on llm protocol config.
    #[serde(rename = "protocolCode")]
    pub protocol_code: String,
}
