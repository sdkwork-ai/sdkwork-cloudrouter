use serde::{Deserialize, Serialize};

use crate::models::{OpenAiRechargeBalance};

/// OpenAI-compatible open ai recharge balance envelope schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeBalanceEnvelope {
    /// SDKWork success code; always 0.
    pub code: i64,

    /// Data field on the open ai recharge balance envelope, using the open ai recharge balance module.
    pub data: OpenAiRechargeBalance,

    /// Server trace identifier.
    #[serde(rename = "traceId")]
    pub trace_id: String,
}
