use serde::{Deserialize, Serialize};

use crate::models::{OpenAiRechargeOptions};

/// OpenAI-compatible open ai recharge options envelope schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeOptionsEnvelope {
    /// SDKWork success code; always 0.
    pub code: i64,

    /// Data field on the open ai recharge options envelope, using the open ai recharge options module.
    pub data: OpenAiRechargeOptions,

    /// Server trace identifier.
    #[serde(rename = "traceId")]
    pub trace_id: String,
}
