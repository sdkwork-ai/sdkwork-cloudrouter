use serde::{Deserialize, Serialize};

/// Upstream supplier endpoint schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierEndpoint {
    /// Base url field on upstream supplier endpoint.
    #[serde(rename = "baseUrl")]
    pub base_url: String,

    /// Endpoint code field on upstream supplier endpoint.
    #[serde(rename = "endpointCode")]
    pub endpoint_code: String,

    /// Endpoint name field on upstream supplier endpoint.
    #[serde(rename = "endpointName")]
    pub endpoint_name: String,

    /// Environment field on upstream supplier endpoint.
    pub environment: i64,

    /// Health status field on upstream supplier endpoint.
    #[serde(rename = "healthStatus")]
    pub health_status: i64,

    /// Id field on upstream supplier endpoint.
    pub id: String,

    /// Priority field on upstream supplier endpoint.
    pub priority: i64,

    /// Protocol code field on upstream supplier endpoint.
    #[serde(rename = "protocolCode")]
    pub protocol_code: String,

    /// Region code field on upstream supplier endpoint.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Routing weight field on upstream supplier endpoint.
    #[serde(rename = "routingWeight")]
    pub routing_weight: i64,

    /// Status field on upstream supplier endpoint.
    pub status: i64,

    /// Timeout ms field on upstream supplier endpoint.
    #[serde(rename = "timeoutMs")]
    pub timeout_ms: i64,

    /// Vendor codes field on upstream supplier endpoint.
    #[serde(rename = "vendorCodes")]
    pub vendor_codes: Vec<String>,
}
