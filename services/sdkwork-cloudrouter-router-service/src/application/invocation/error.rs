#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InvocationErrorKind {
    InvalidRequest,
    Authentication,
    Authorization,
    /// Request rejected because the account group's model blacklist/whitelist
    /// forbids the requested model. Maps to HTTP 403.
    ModelForbidden,
    /// Organization team traffic was rejected because the resolved member has no
    /// active commercial membership team seat for the billing organization.
    /// Distinct from `Authorization` so clients can surface the seat state
    /// instead of a generic permission failure. Maps to HTTP 403.
    TeamSeatRequired,
    /// Membership team-seat admission could not be evaluated (resolver missing
    /// or storage unavailable). Organization traffic fails closed. Maps to 503.
    TeamSeatUnavailable,
    /// Organization team-plan billable traffic has no usable, unreserved
    /// account-owned Token Bank Credits (the enterprise service is not
    /// available). Distinct from `InsufficientBalance` because this gate runs
    /// before pricing/precharge and cannot be bypassed by a postpaid or
    /// credit-line billing policy. Maps to HTTP 403.
    TeamCreditsRequired,
    /// The account-owned team credit availability could not be evaluated.
    /// Organization traffic fails closed. Maps to HTTP 503.
    TeamCreditsUnavailable,
    ResourceClassification,
    Routing,
    Pricing,
    /// The operation is published but its vendor billing/reconciliation path is
    /// deliberately not enabled yet. Distinct from `Pricing` (a misconfigured
    /// price book) because retrying cannot fix it; maps to HTTP 501.
    BillingUnavailable,
    /// The wallet, credits, or plan backing the request cannot fund it and the
    /// caller can self-heal by recharging. Distinct from `Pricing` (misconfigured
    /// price book) and `Dispatch` (upstream failure) because it maps to HTTP 402
    /// with a funding action instead of a retry hint.
    InsufficientBalance,
    Dispatch,
    ProviderPassthroughFailed,
    Usage,
    Telemetry,
    Idempotency,
    /// Request rejected because a concurrency or rate limit was exceeded
    /// (e.g. tenant in-flight request cap). Maps to HTTP 429.
    RateLimit,
    Internal,
}

impl InvocationErrorKind {
    pub fn code(self) -> &'static str {
        match self {
            Self::InvalidRequest => "invalid_request",
            Self::Authentication => "authentication_failed",
            Self::Authorization => "authorization_failed",
            Self::ModelForbidden => "model_forbidden",
            Self::TeamSeatRequired => "team_seat_required",
            Self::TeamSeatUnavailable => "team_seat_unavailable",
            Self::TeamCreditsRequired => "team_credits_required",
            Self::TeamCreditsUnavailable => "team_credits_unavailable",
            Self::ResourceClassification => "resource_classification_failed",
            Self::Routing => "routing_failed",
            Self::Pricing => "pricing_failed",
            Self::BillingUnavailable => "billing_unavailable",
            Self::InsufficientBalance => "insufficient_balance",
            Self::Dispatch => "dispatch_failed",
            Self::ProviderPassthroughFailed => "provider_passthrough_failed",
            Self::Usage => "usage_failed",
            Self::Telemetry => "telemetry_failed",
            Self::Idempotency => "idempotency_error",
            Self::RateLimit => "rate_limit_exceeded",
            Self::Internal => "internal_error",
        }
    }

    /// OpenAI-compatible error `type` for the gateway's public OpenAI-format
    /// error envelope. OpenAI SDKs and clients match on these canonical values
    /// (`authentication_error`, `rate_limit_error`, `invalid_request_error`,
    /// `permission_error`, `conflict_error`, `server_error`, ...) to drive
    /// retry/backoff and user-facing messaging, so the public `type` field must
    /// use the official vocabulary even though the detailed machine `code`
    /// keeps the internal reason.
    pub fn openai_error_type(self) -> &'static str {
        match self {
            Self::InvalidRequest | Self::ResourceClassification => "invalid_request_error",
            Self::Authentication => "authentication_error",
            Self::Authorization
            | Self::ModelForbidden
            | Self::TeamSeatRequired
            | Self::TeamCreditsRequired => {
                "permission_error"
            }
            Self::Idempotency => "conflict_error",
            Self::RateLimit => "rate_limit_error",
            // OpenAI's official vocabulary has a dedicated value for a funding
            // shortfall; clients already special-case it, so map it here rather
            // than letting it fall into `server_error` (which is what made the
            // message read as an upstream outage).
            Self::InsufficientBalance => "insufficient_quota",
            Self::Routing
            | Self::Pricing
            | Self::BillingUnavailable
            | Self::TeamSeatUnavailable
            | Self::TeamCreditsUnavailable
            | Self::Dispatch
            | Self::ProviderPassthroughFailed
            | Self::Usage
            | Self::Telemetry
            | Self::Internal => "server_error",
        }
    }

    /// Whether this kind's `message` is authored for the caller.
    ///
    /// Client-caused rejections carry an actionable reason ("model not found",
    /// "insufficient balance", "idempotency key reused with a different body").
    /// Server-side failures do not: their message is assembled from internal
    /// detail — database error text, connection strings, file paths, stack
    /// notes — and echoing it to the caller is a disclosure, not a courtesy.
    /// Those kinds get [`public_message`](Self::public_message) instead, and the
    /// real reason stays in the gateway logs keyed by the request id.
    pub fn exposes_message(self) -> bool {
        match self {
            Self::InvalidRequest
            | Self::ResourceClassification
            | Self::Authentication
            | Self::Authorization
            | Self::ModelForbidden
            | Self::TeamSeatRequired
            | Self::TeamSeatUnavailable
            | Self::TeamCreditsRequired
            | Self::TeamCreditsUnavailable
            | Self::Idempotency
            | Self::RateLimit
            | Self::InsufficientBalance
            | Self::Routing
            // A published-but-unimplemented billing mode is a deliberate
            // gateway answer, not a failure that could leak internals.
            | Self::BillingUnavailable => true,
            Self::Pricing
            | Self::Dispatch
            | Self::ProviderPassthroughFailed
            | Self::Usage
            | Self::Telemetry
            | Self::Internal => false,
        }
    }

    /// Caller-safe message for a server-side failure.
    ///
    /// Deliberately flat: the machine `code` and the `x-request-id` header are
    /// what let a client (or support) correlate with the gateway log, so the
    /// body does not need to guess at a cause it cannot see.
    pub fn public_message(self) -> &'static str {
        match self {
            Self::Pricing => "pricing is temporarily unavailable for this model",
            Self::Dispatch => "the upstream provider could not be reached",
            Self::ProviderPassthroughFailed => "the upstream provider rejected the request",
            Self::Usage | Self::Telemetry => "usage accounting failed for this request",
            Self::Internal => "the gateway could not complete the request",
            _ => "the request could not be completed",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationError {
    pub kind: InvocationErrorKind,
    pub message: String,
    /// `Retry-After` hint for `RateLimit` rejections (RFC 6585).
    pub retry_after_secs: Option<u64>,
}

impl InvocationError {
    pub fn new(kind: InvocationErrorKind, message: impl Into<String>) -> Self {
        Self {
            kind,
            message: message.into(),
            retry_after_secs: None,
        }
    }

    /// Attaches a `Retry-After` hint (used by rate-limit rejections).
    pub fn with_retry_after(mut self, retry_after_secs: u64) -> Self {
        self.retry_after_secs = Some(retry_after_secs);
        self
    }
}

impl std::fmt::Display for InvocationError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "{}: {}", self.kind.code(), self.message)
    }
}

impl std::error::Error for InvocationError {}

#[cfg(test)]
mod tests {
    use super::{InvocationError, InvocationErrorKind};

    #[test]
    fn openai_error_type_maps_internal_kinds_to_official_vocabulary() {
        assert_eq!(
            "invalid_request_error",
            InvocationErrorKind::InvalidRequest.openai_error_type()
        );
        assert_eq!(
            "invalid_request_error",
            InvocationErrorKind::ResourceClassification.openai_error_type()
        );
        assert_eq!(
            "authentication_error",
            InvocationErrorKind::Authentication.openai_error_type()
        );
        assert_eq!(
            "permission_error",
            InvocationErrorKind::Authorization.openai_error_type()
        );
        assert_eq!(
            "permission_error",
            InvocationErrorKind::ModelForbidden.openai_error_type()
        );
        assert_eq!(
            "conflict_error",
            InvocationErrorKind::Idempotency.openai_error_type()
        );
        assert_eq!(
            "rate_limit_error",
            InvocationErrorKind::RateLimit.openai_error_type()
        );
        for kind in [
            InvocationErrorKind::Routing,
            InvocationErrorKind::Pricing,
            InvocationErrorKind::Dispatch,
            InvocationErrorKind::ProviderPassthroughFailed,
            InvocationErrorKind::Usage,
            InvocationErrorKind::Telemetry,
            InvocationErrorKind::Internal,
        ] {
            assert_eq!("server_error", kind.openai_error_type());
        }
    }

    #[test]
    fn retry_after_hint_is_attached_to_rate_limit_errors() {
        let error = InvocationError::new(
            InvocationErrorKind::RateLimit,
            "tenant in-flight concurrency limit exceeded",
        )
        .with_retry_after(1);
        assert_eq!(Some(1), error.retry_after_secs);
        assert_eq!("rate_limit_error", error.kind.openai_error_type());
    }

    #[test]
    fn detailed_internal_code_is_kept_alongside_official_type() {
        let error = InvocationError::new(
            InvocationErrorKind::Routing,
            "no routable upstream account/model",
        );
        assert_eq!("routing_failed", error.kind.code());
        assert_eq!("server_error", error.kind.openai_error_type());
    }
}
