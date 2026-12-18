//! Commercial team-seat LOGIN trigger port.
//!
//! A `login` department policy grants a commercial seat only when the covered
//! member actually logs in / uses the product. CloudRouter is a trusted
//! in-process caller that knows the authenticated member and the resolved
//! organization billing subject; it asks `sdkwork-membership` to run its
//! system/self login trigger BEFORE seat admission reads the ledger. If the
//! trigger allocates a DEPT_LOGIN grant, the following admission sees the new
//! active seat. If it does not allocate (no covering policy, no capacity,
//! blacklisted member, inactive subscription), admission denies as today.
//!
//! The request ids MUST come from the verified request context (tenant and
//! authenticated user) and the resolved billing subject (organization). A
//! client-supplied user/organization selector is never accepted here.

use async_trait::async_trait;

/// Verified member/organization whose organization traffic is being admitted.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TeamSeatLoginTriggerRequest {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
}

/// Result of one login-trigger attempt.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TeamSeatLoginTriggerOutcome {
    /// The member already occupied a seat or the membership-owned trigger
    /// allocated one from a covering `login` policy. Admission can now read
    /// the active ledger row.
    SeatAvailable { seat_no: i64 },
    /// No allocation happened for a deterministic, caller-changeable reason
    /// (for example no covering login policy, capacity exhausted, blacklist or
    /// an inactive member/subscription). The existing seat admission decision
    /// still runs and produces today's denial.
    NoAllocation { reason_code: &'static str },
}

/// Typed trigger failures. These are infrastructure/configuration conditions:
/// organization traffic fails closed with a typed 503 instead of skipping the
/// trigger or reclassifying the request as personal billing.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TeamSeatLoginTriggerError {
    /// The adapter was not configured for this deployment.
    ResolverUnavailable,
    /// The membership store could not evaluate the trigger. The message is
    /// redacted to a stable reason and never exposes storage text.
    Infrastructure(String),
}

impl TeamSeatLoginTriggerError {
    /// Stable machine-readable reason code, safe for logs and error mapping.
    pub const fn code(&self) -> &'static str {
        match self {
            Self::ResolverUnavailable => "team_seat_login_trigger_unavailable",
            Self::Infrastructure(_) => "team_seat_login_trigger_failed",
        }
    }

    /// Redacted human-readable description.
    pub fn message(&self) -> &str {
        match self {
            Self::ResolverUnavailable => "the membership team seat login trigger is not configured",
            Self::Infrastructure(message) => message.as_str(),
        }
    }
}

/// In-process trigger for the authenticated member's LOGIN seat policy.
#[async_trait]
pub trait TeamSeatLoginTrigger: Send + Sync {
    async fn trigger_login(
        &self,
        request: &TeamSeatLoginTriggerRequest,
    ) -> Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError>;
}
