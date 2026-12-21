use serde::{Deserialize, Serialize};

use crate::models::{OpenAiRechargeOrder};

/// OpenAI-compatible open ai recharge order envelope schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeOrderEnvelope {
    /// SDKWork success code; always 0.
    pub code: i64,

    /// Data field on the open ai recharge order envelope, using the open ai recharge order module.
    pub data: OpenAiRechargeOrder,

    /// Server trace identifier.
    #[serde(rename = "traceId")]
    pub trace_id: String,
}
