use serde::{Deserialize, Serialize};

/// Upstream supplier endpoint input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierEndpointInput {
    /// Base url field on upstream supplier endpoint input.
    #[serde(rename = "baseUrl")]
    pub base_url: String,

    /// Endpoint code field on upstream supplier endpoint input.
    #[serde(rename = "endpointCode")]
    pub endpoint_code: String,

    /// Endpoint name field on upstream supplier endpoint input.
    #[serde(rename = "endpointName")]
    pub endpoint_name: String,

    /// Environment field on upstream supplier endpoint input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment: Option<i64>,

    /// Priority field on upstream supplier endpoint input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Protocol code field on upstream supplier endpoint input.
    #[serde(rename = "protocolCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub protocol_code: Option<String>,

    /// Region code field on upstream supplier endpoint input.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Routing weight field on upstream supplier endpoint input.
    #[serde(rename = "routingWeight")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub routing_weight: Option<i64>,

    /// Status field on upstream supplier endpoint input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Timeout ms field on upstream supplier endpoint input.
    #[serde(rename = "timeoutMs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timeout_ms: Option<i64>,

    /// Vendor codes field on upstream supplier endpoint input.
    #[serde(rename = "vendorCodes")]
    pub vendor_codes: Vec<String>,
}
