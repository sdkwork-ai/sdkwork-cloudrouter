use serde::{Deserialize, Serialize};

/// Runtime invocation item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RuntimeInvocationItem {
    /// Agent run id field on runtime invocation item.
    #[serde(rename = "agentRunId")]
    pub agent_run_id: String,

    /// Agent run step id field on runtime invocation item.
    #[serde(rename = "agentRunStepId")]
    pub agent_run_step_id: String,

    /// Agent session id field on runtime invocation item.
    #[serde(rename = "agentSessionId")]
    pub agent_session_id: String,

    /// Approval policy field on runtime invocation item.
    #[serde(rename = "approvalPolicy")]
    pub approval_policy: String,

    /// Attempt no field on runtime invocation item.
    #[serde(rename = "attemptNo")]
    pub attempt_no: String,

    /// Chat item id field on runtime invocation item.
    #[serde(rename = "chatItemId")]
    pub chat_item_id: String,

    /// Chat turn id field on runtime invocation item.
    #[serde(rename = "chatTurnId")]
    pub chat_turn_id: String,

    /// Completed at field on runtime invocation item.
    #[serde(rename = "completedAt")]
    pub completed_at: String,

    /// Conversation id field on runtime invocation item.
    #[serde(rename = "conversationId")]
    pub conversation_id: String,

    /// Created at field on runtime invocation item.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Cwd field on runtime invocation item.
    pub cwd: String,

    /// Endpoint field on runtime invocation item.
    pub endpoint: String,

    /// Error code field on runtime invocation item.
    #[serde(rename = "errorCode")]
    pub error_code: String,

    /// Error message masked field on runtime invocation item.
    #[serde(rename = "errorMessageMasked")]
    pub error_message_masked: String,

    /// Error type field on runtime invocation item.
    #[serde(rename = "errorType")]
    pub error_type: String,

    /// Exit code field on runtime invocation item.
    #[serde(rename = "exitCode")]
    pub exit_code: String,

    /// Finish reason field on runtime invocation item.
    #[serde(rename = "finishReason")]
    pub finish_reason: String,

    /// Id field on runtime invocation item.
    pub id: String,

    /// Invocation no field on runtime invocation item.
    #[serde(rename = "invocationNo")]
    pub invocation_no: String,

    /// Invocation type field on runtime invocation item.
    #[serde(rename = "invocationType")]
    pub invocation_type: String,

    /// Latency ms field on runtime invocation item.
    #[serde(rename = "latencyMs")]
    pub latency_ms: String,

    /// Model field on runtime invocation item.
    pub model: String,

    /// Permission mode field on runtime invocation item.
    #[serde(rename = "permissionMode")]
    pub permission_mode: String,

    /// Provider field on runtime invocation item.
    pub provider: String,

    /// Provider conversation id field on runtime invocation item.
    #[serde(rename = "providerConversationId")]
    pub provider_conversation_id: String,

    /// Provider response id field on runtime invocation item.
    #[serde(rename = "providerResponseId")]
    pub provider_response_id: String,

    /// Provider session id field on runtime invocation item.
    #[serde(rename = "providerSessionId")]
    pub provider_session_id: String,

    /// Provider step id field on runtime invocation item.
    #[serde(rename = "providerStepId")]
    pub provider_step_id: String,

    /// Runtime field on runtime invocation item.
    pub runtime: String,

    /// Sandbox policy field on runtime invocation item.
    #[serde(rename = "sandboxPolicy")]
    pub sandbox_policy: String,

    /// Started at field on runtime invocation item.
    #[serde(rename = "startedAt")]
    pub started_at: String,

    /// Status field on runtime invocation item.
    pub status: String,

    /// Streaming field on runtime invocation item.
    pub streaming: bool,

    /// Tool call id field on runtime invocation item.
    #[serde(rename = "toolCallId")]
    pub tool_call_id: String,

    /// Tool name field on runtime invocation item.
    #[serde(rename = "toolName")]
    pub tool_name: String,

    /// Trace id field on runtime invocation item.
    #[serde(rename = "traceId")]
    pub trace_id: String,

    /// Ttft ms field on runtime invocation item.
    #[serde(rename = "ttftMs")]
    pub ttft_ms: String,
}
