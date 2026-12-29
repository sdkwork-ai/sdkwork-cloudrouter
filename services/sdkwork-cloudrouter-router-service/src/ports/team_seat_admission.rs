//! Commercial team-seat admission port.
//!
//! `sdkwork-membership` is the sole authority for commercial team seats
//! (`membership_subscription` + `membership_seat_assignment`). IAM application
//! enterprise seats (`iam_application_enterprise_order/seat`) are a separate
//! application-authorization product and are never consulted here.
//!
//! The admission decision is requested only for an organization billing
//! subject. Personal / consumer traffic never needs a membership team seat.

use async_trait::async_trait;

/// The resolved member and organization whose team traffic is being admitted.
///
/// These ids come from the authenticated gateway/billing-subject context, never
/// from a client-supplied seat or organization header.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TeamSeatAdmissionRequest {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
}

/// Verified evidence that the requested team traffic is licensed.
///
/// The ids belong to the membership-owned seat ledger and are only used for
/// immutable usage attribution; they are never written back to the ledger.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TeamSeatAdmission {
    pub subscription_id: String,
    pub seat_assignment_id: String,
    pub seat_no: i64,
    pub subscription_status: String,
    /// IAM organization membership id snapshotted on the seat assignment.
    /// Used for per-organization-member usage/request-log attribution; it is
    /// evidence only and is never written back to the membership ledger.
    pub organization_member_id: Option<String>,
}

/// Typed admission failures, grouped by whether the caller can change anything.
///
/// Refusals are permanent for this request (no active seat, ineffective or
/// mismatched subscription, inactive member). Unavailability is a fail-closed
/// infrastructure condition: the caller must not be admitted and must not be
/// silently reclassified as personal billing.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TeamSeatAdmissionError {
    /// No active membership seat assignment is scoped to this member and
    /// organization.
    SeatNotAssigned,
    /// The seat's membership subscription is not currently effective
    /// (expired, cancelled, suspended, terminated, or not yet active).
    SubscriptionInactive {
        subscription_id: String,
        status: String,
    },
    /// The membership subscription does not belong to the resolved tenant and
    /// organization, or is not bound to an organization.
    SubscriptionScopeMismatch,
    /// The resolved member is not an active member of the organization.
    MemberInactive,
    /// The resolver was not configured for this deployment.
    ResolverUnavailable,
    /// The membership store could not be read. Fail closed without exposing
    /// storage details to the caller.
    Infrastructure(String),
}

impl TeamSeatAdmissionError {
    /// Stable machine-readable reason code surfaced to API clients.
    pub const fn code(&self) -> &'static str {
        match self {
            Self::SeatNotAssigned => "team_seat_not_assigned",
            Self::SubscriptionInactive { .. } => "team_subscription_inactive",
            Self::SubscriptionScopeMismatch => "team_subscription_scope_mismatch",
            Self::MemberInactive => "team_member_inactive",
            Self::ResolverUnavailable => "team_seat_resolver_unavailable",
            Self::Infrastructure(_) => "team_seat_lookup_failed",
        }
    }

    /// True when admission cannot be evaluated because the resolver or its
    /// backing store is unavailable. Such failures must fail closed.
    pub const fn is_unavailable(&self) -> bool {
        matches!(self, Self::ResolverUnavailable | Self::Infrastructure(_))
    }

    pub fn message(&self) -> String {
        match self {
            Self::SeatNotAssigned => {
                "no active membership team seat is assigned to the member in this organization"
                    .to_owned()
            }
            Self::SubscriptionInactive {
                subscription_id,
                status,
            } => format!(
                "membership team subscription {subscription_id} is not currently effective (status: {status})"
            ),
            Self::SubscriptionScopeMismatch => {
                "membership team subscription does not belong to the resolved tenant and organization"
                    .to_owned()
            }
            Self::MemberInactive => {
                "the resolved member is not an active member of the organization".to_owned()
            }
            Self::ResolverUnavailable => {
                "the membership team seat admission resolver is not configured".to_owned()
            }
            Self::Infrastructure(_) => {
                "membership team seat admission is temporarily unavailable".to_owned()
            }
        }
    }
}

/// Read-only resolver for the commercial team-seat ledger.
#[async_trait]
pub trait TeamSeatAdmissionResolver: Send + Sync {
    async fn admit(
        &self,
        request: &TeamSeatAdmissionRequest,
    ) -> Result<TeamSeatAdmission, TeamSeatAdmissionError>;
}
