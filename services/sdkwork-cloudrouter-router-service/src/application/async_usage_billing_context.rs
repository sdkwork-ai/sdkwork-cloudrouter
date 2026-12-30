//! Server-authored billing attribution for asynchronous usage tasks.
//!
//! Asynchronous creates return before the billable quantity is known, so the
//! task row must carry enough server-resolved context to reconstruct the same
//! billing subject at completion. Nothing in this context is read from a
//! request body or header: the billing owner, organization and membership
//! seat evidence all come from the verified invocation subject/admission.
//!
//! The persisted BYOK/non-billing-account/route classification is evidence
//! only. Completion always re-reads the authoritative membership seat, the
//! account's `billing_enabled` flag, and the account Credits/billing policy
//! before pricing or debiting; a task metadata field can never waive a charge
//! by itself.

use serde_json::{Map, Value, json};

use crate::application::invocation::BillingMode;
use crate::application::{
    ACCOUNT_BILLING_DISABLED_WAIVER_REASON, TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON,
};
use crate::domain::{AsyncUsageTask, BillingOwnerKind, DomainError, DomainResult};
use crate::ports::TeamSeatAdmission;

use super::Invocation;

pub(crate) const BILLING_CONTEXT_VERSION: i64 = 1;

const BILLING_OWNER: &str = "billingOwner";
const BILLING_ORGANIZATION_ID: &str = "billingOrganizationId";
const BILLING_MODE: &str = "billingMode";
const BILLING_ADMISSION: &str = "billingAdmission";
const MEMBERSHIP_SUBSCRIPTION_ID: &str = "membershipSubscriptionId";
const MEMBERSHIP_SEAT_ASSIGNMENT_ID: &str = "membershipSeatAssignmentId";
const MEMBERSHIP_SEAT_NO: &str = "membershipSeatNo";
const MEMBERSHIP_SUBSCRIPTION_STATUS: &str = "membershipSubscriptionStatus";
const ORGANIZATION_MEMBER_ID: &str = "organizationMemberId";
const BILLING_ORGANIZATION_NAME_SNAPSHOT: &str = "billingOrganizationNameSnapshot";
const CAPTURED_AT_EPOCH_MILLIS: &str = "billingContextCapturedAtEpochMillis";
const BILLING_CONTEXT_VERSION_FIELD: &str = "billingContextVersion";
const COMPLETION_BILLING_DECISION: &str = "completionBillingDecision";

/// Persisted, server-resolved billing attribution for one async task.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct AsyncUsageBillingContext {
    pub billing_owner: BillingOwnerKind,
    pub billing_organization_id: i64,
    pub membership_subscription_id: Option<String>,
    pub membership_seat_assignment_id: Option<String>,
    pub membership_seat_no: Option<i64>,
    pub membership_subscription_status: Option<String>,
    pub organization_member_id: Option<String>,
    pub billing_organization_name_snapshot: Option<String>,
    pub captured_at_epoch_millis: i64,
}

impl AsyncUsageBillingContext {
    /// Personal legacy/fallback context for a task created before the billing
    /// metadata existed. Only used when the task itself has no organization
    /// scope; an organization-scoped task without persisted context fails
    /// closed in `persisted_billing_context`.
    pub(crate) fn legacy_personal() -> Self {
        Self {
            billing_owner: BillingOwnerKind::Personal,
            billing_organization_id: 0,
            membership_subscription_id: None,
            membership_seat_assignment_id: None,
            membership_seat_no: None,
            membership_subscription_status: None,
            organization_member_id: None,
            billing_organization_name_snapshot: None,
            captured_at_epoch_millis: 0,
        }
    }

    pub(crate) fn is_organization(&self) -> bool {
        self.billing_owner == BillingOwnerKind::Organization
    }

    /// Captures the verified invocation billing subject, membership seat
    /// evidence and server-owned route/admission classification.
    pub(crate) fn from_invocation(invocation: &Invocation) -> DomainResult<Self> {
        let billing_owner = invocation.subject.billing_owner;
        let billing_organization_id = match billing_owner {
            BillingOwnerKind::Organization => invocation.subject.billing_organization_id,
            BillingOwnerKind::Personal => 0,
        };
        let (
            subscription_id,
            seat_assignment_id,
            seat_no,
            subscription_status,
            organization_member_id,
        ) = match billing_owner {
                BillingOwnerKind::Organization => {
                    if invocation.subject.tenant_id <= 0 || invocation.subject.user_id <= 0 {
                        return Err(DomainError::new(
                            "organization async usage requires a verified tenant and member",
                        ));
                    }
                    if billing_organization_id <= 0 {
                        return Err(DomainError::new(
                            "organization async usage requires a verified billing organization",
                        ));
                    }
                    let attribution = invocation
                        .subject
                        .session_usage_attribution
                        .as_ref()
                        .ok_or_else(|| {
                            DomainError::new(
                                "organization async usage requires verified membership seat evidence",
                            )
                        })?;
                    let subscription_id = non_empty(
                        attribution.membership_subscription_id.as_deref(),
                        "membership subscription",
                    )?;
                    let seat_assignment_id = non_empty(
                        attribution.membership_seat_assignment_id.as_deref(),
                        "membership seat assignment",
                    )?;
                    let seat_no = attribution.membership_seat_no.filter(|value| *value > 0);
                    let subscription_status = attribution
                        .membership_subscription_status
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty())
                        .map(str::to_owned);
                    let organization_member_id = attribution
                        .organization_member_id
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty())
                        .map(str::to_owned);
                    (
                        Some(subscription_id),
                        Some(seat_assignment_id),
                        seat_no,
                        subscription_status,
                        organization_member_id,
                    )
                }
                BillingOwnerKind::Personal => (None, None, None, None, None),
            };
        let billing_organization_name_snapshot = invocation
            .usage_attribution(0)
            .billing_organization_name_snapshot
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty());
        Ok(Self {
            billing_owner,
            billing_organization_id,
            membership_subscription_id: subscription_id,
            membership_seat_assignment_id: seat_assignment_id,
            membership_seat_no: seat_no,
            membership_subscription_status: subscription_status,
            organization_member_id,
            billing_organization_name_snapshot,
            captured_at_epoch_millis: chrono::Utc::now().timestamp_millis().max(1),
        })
    }

    /// Writes the metadata fields. All values are server-resolved; callers
    /// must not merge request-supplied billing fields into this map.
    pub(crate) fn write_metadata(
        &self,
        metadata: &mut Map<String, Value>,
        invocation: &Invocation,
    ) {
        metadata.insert(
            BILLING_OWNER.to_owned(),
            Value::String(self.billing_owner.as_str().to_owned()),
        );
        metadata.insert(
            BILLING_ORGANIZATION_ID.to_owned(),
            Value::from(self.billing_organization_id),
        );
        metadata.insert(
            BILLING_MODE.to_owned(),
            Value::String(billing_mode_code(&invocation.billing.mode).to_owned()),
        );
        metadata.insert(
            BILLING_ADMISSION.to_owned(),
            Value::String(billing_admission_code(invocation).to_owned()),
        );
        metadata.insert(
            BILLING_CONTEXT_VERSION_FIELD.to_owned(),
            Value::from(BILLING_CONTEXT_VERSION),
        );
        metadata.insert(
            CAPTURED_AT_EPOCH_MILLIS.to_owned(),
            Value::from(self.captured_at_epoch_millis),
        );
        if let Some(subscription_id) = self.membership_subscription_id.as_deref() {
            metadata.insert(
                MEMBERSHIP_SUBSCRIPTION_ID.to_owned(),
                Value::String(subscription_id.to_owned()),
            );
        }
        if let Some(seat_assignment_id) = self.membership_seat_assignment_id.as_deref() {
            metadata.insert(
                MEMBERSHIP_SEAT_ASSIGNMENT_ID.to_owned(),
                Value::String(seat_assignment_id.to_owned()),
            );
        }
        if let Some(seat_no) = self.membership_seat_no {
            metadata.insert(MEMBERSHIP_SEAT_NO.to_owned(), Value::from(seat_no));
        }
        if let Some(status) = self.membership_subscription_status.as_deref() {
            metadata.insert(
                MEMBERSHIP_SUBSCRIPTION_STATUS.to_owned(),
                Value::String(status.to_owned()),
            );
        }
        if let Some(member_id) = self.organization_member_id.as_deref() {
            metadata.insert(
                ORGANIZATION_MEMBER_ID.to_owned(),
                Value::String(member_id.to_owned()),
            );
        }
        if let Some(name) = self.billing_organization_name_snapshot.as_deref() {
            metadata.insert(
                BILLING_ORGANIZATION_NAME_SNAPSHOT.to_owned(),
                Value::String(name.to_owned()),
            );
        }
    }

    /// Reconstructs the membership attribution snapshot at completion from the
    /// freshly revalidated admission. The persisted ids must match this
    /// admission before it is called.
    pub(crate) fn usage_attribution(
        &self,
        admission: &TeamSeatAdmission,
        authorization_organization_id: i64,
    ) -> crate::ports::GatewayUsageAttribution {
        let mut attribution = crate::ports::GatewayUsageAttribution::resolved(
            authorization_organization_id,
            self.billing_organization_id,
            self.captured_at_epoch_millis.max(1),
        );
        attribution.organization_member_id = self.organization_member_id.clone();
        attribution.billing_organization_name_snapshot =
            self.billing_organization_name_snapshot.clone();
        if authorization_organization_id == self.billing_organization_id {
            attribution.authorization_organization_name_snapshot =
                self.billing_organization_name_snapshot.clone();
        }
        attribution.apply_membership_team_seat(admission);
        attribution
    }

    /// Whether the current authoritative admission is the same membership seat
    /// that was verified and persisted at task creation.
    pub(crate) fn matches_admission(&self, admission: &TeamSeatAdmission) -> bool {
        self.membership_subscription_id.as_deref() == Some(admission.subscription_id.as_str())
            && self.membership_seat_assignment_id.as_deref()
                == Some(admission.seat_assignment_id.as_str())
    }

    /// Serializes the completion billing decision before pricing/debiting.
    /// Only the server-owned BYOK and non-billing-account waiver reasons are
    /// allowed to waive a charge; every other outcome is an ordinary charged
    /// decision.
    pub(crate) fn completion_decision_json(&self, waived: Option<&str>) -> DomainResult<Value> {
        if !self.is_organization() {
            return Err(DomainError::new(
                "personal async usage does not persist an organization completion decision",
            ));
        }
        if waived.is_some_and(|reason| !is_supported_completion_waiver_reason(reason)) {
            return Err(DomainError::new(
                "async usage completion decision has an unsupported waiver reason",
            ));
        }
        if self.membership_subscription_id.is_none() || self.membership_seat_assignment_id.is_none() {
            return Err(DomainError::new(
                "organization completion decision requires membership seat evidence",
            ));
        }
        Ok(json!({
            "version": BILLING_CONTEXT_VERSION,
            "billingOwner": self.billing_owner.as_str(),
            "billingOrganizationId": self.billing_organization_id,
            "membershipSubscriptionId": self.membership_subscription_id.as_deref(),
            "membershipSeatAssignmentId": self.membership_seat_assignment_id.as_deref(),
            "organizationMemberId": self.organization_member_id.as_deref(),
            "waived": waived.is_some(),
            "waiverReason": waived,
            "decidedAtEpochMillis": chrono::Utc::now().timestamp_millis().max(1),
        }))
    }
}

/// Completion billing decision already persisted for an organization task.
///
/// Once persisted, a retry reuses this decision after revalidating the current
/// seat and account admission, so a previously waived task cannot flip into a
/// charge (or vice versa) because of a policy change between attempts.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct PersistedCompletionBillingDecision {
    pub billing_organization_id: i64,
    pub membership_subscription_id: String,
    pub membership_seat_assignment_id: String,
    pub waived: bool,
    pub waiver_reason: Option<String>,
}

impl PersistedCompletionBillingDecision {
    pub(crate) fn matches_context(&self, context: &AsyncUsageBillingContext) -> bool {
        self.billing_organization_id == context.billing_organization_id
            && self.membership_subscription_id.as_str()
                == context.membership_subscription_id.as_deref().unwrap_or_default()
            && self.membership_seat_assignment_id.as_str()
                == context.membership_seat_assignment_id.as_deref().unwrap_or_default()
            && (!self.waived
                || self
                    .waiver_reason
                    .as_deref()
                    .is_some_and(is_supported_completion_waiver_reason))
    }
}

/// Parses the server-authored metadata for an async task.
///
/// Returns `Ok(None)` only for legacy tasks with no billing metadata. Callers
/// must treat a missing context on an organization-scoped task as fail-closed.
/// Classification fields (`billingMode`/`billingAdmission`) are evidence only
/// and intentionally never influence the settlement decision.
pub(crate) fn persisted_billing_context(
    task: &AsyncUsageTask,
) -> DomainResult<Option<AsyncUsageBillingContext>> {
    let Some(metadata) = task.metadata.as_ref().and_then(Value::as_object) else {
        return Ok(None);
    };
    let Some(owner_value) = metadata.get(BILLING_OWNER) else {
        return Ok(None);
    };
    let owner = match owner_value.as_str() {
        Some("personal") => BillingOwnerKind::Personal,
        Some("organization") => BillingOwnerKind::Organization,
        _ => {
            return Err(DomainError::new(
                "async usage task has an invalid persisted billing owner",
            ));
        }
    };
    let billing_organization_id = metadata
        .get(BILLING_ORGANIZATION_ID)
        .and_then(Value::as_i64)
        .ok_or_else(|| {
            DomainError::new("async usage task is missing its persisted billing organization")
        })?;
    if billing_organization_id < 0 {
        return Err(DomainError::new(
            "async usage task has an invalid persisted billing organization",
        ));
    }
    let version = metadata
        .get(BILLING_CONTEXT_VERSION_FIELD)
        .and_then(Value::as_i64)
        .ok_or_else(|| {
            DomainError::new("async usage task is missing its billing context version")
        })?;
    if version != BILLING_CONTEXT_VERSION {
        return Err(DomainError::new(format!(
            "async usage task has unsupported billing context version {version}"
        )));
    }
    let captured_at_epoch_millis = metadata
        .get(CAPTURED_AT_EPOCH_MILLIS)
        .and_then(Value::as_i64)
        .filter(|value| *value > 0)
        .ok_or_else(|| {
            DomainError::new("async usage task is missing its billing context creation time")
        })?;

    match owner {
        BillingOwnerKind::Personal => {
            if billing_organization_id != 0 {
                return Err(DomainError::new(
                    "personal async usage task has a non-zero billing organization",
                ));
            }
            Ok(Some(AsyncUsageBillingContext {
                billing_owner: owner,
                billing_organization_id,
                membership_subscription_id: None,
                membership_seat_assignment_id: None,
                membership_seat_no: None,
                membership_subscription_status: None,
                organization_member_id: None,
                billing_organization_name_snapshot: None,
                captured_at_epoch_millis,
            }))
        }
        BillingOwnerKind::Organization => {
            if billing_organization_id <= 0 {
                return Err(DomainError::new(
                    "organization async usage task has no positive billing organization",
                ));
            }
            let subscription_id = non_empty(
                metadata
                    .get(MEMBERSHIP_SUBSCRIPTION_ID)
                    .and_then(Value::as_str),
                "membership subscription",
            )?;
            let seat_assignment_id = non_empty(
                metadata
                    .get(MEMBERSHIP_SEAT_ASSIGNMENT_ID)
                    .and_then(Value::as_str),
                "membership seat assignment",
            )?;
            let membership_seat_no = metadata
                .get(MEMBERSHIP_SEAT_NO)
                .and_then(Value::as_i64)
                .filter(|value| *value > 0);
            let membership_subscription_status = metadata
                .get(MEMBERSHIP_SUBSCRIPTION_STATUS)
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .map(str::to_owned);
            let organization_member_id = metadata
                .get(ORGANIZATION_MEMBER_ID)
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .map(str::to_owned);
            if organization_member_id
                .as_ref()
                .is_some_and(|value| value.chars().count() > 64)
            {
                return Err(DomainError::new(
                    "async usage task has an invalid persisted organization member id",
                ));
            }
            let billing_organization_name_snapshot = metadata
                .get(BILLING_ORGANIZATION_NAME_SNAPSHOT)
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .map(str::to_owned);
            if billing_organization_name_snapshot
                .as_ref()
                .is_some_and(|value| value.chars().count() > 200)
            {
                return Err(DomainError::new(
                    "async usage task has an invalid persisted billing organization name",
                ));
            }
            Ok(Some(AsyncUsageBillingContext {
                billing_owner: owner,
                billing_organization_id,
                membership_subscription_id: Some(subscription_id),
                membership_seat_assignment_id: Some(seat_assignment_id),
                membership_seat_no,
                membership_subscription_status,
                organization_member_id,
                billing_organization_name_snapshot,
                captured_at_epoch_millis,
            }))
        }
    }
}

/// Parses the persisted completion billing decision, if one was recorded.
pub(crate) fn persisted_completion_decision(
    task: &AsyncUsageTask,
) -> DomainResult<Option<PersistedCompletionBillingDecision>> {
    let Some(metadata) = task.metadata.as_ref().and_then(Value::as_object) else {
        return Ok(None);
    };
    let Some(decision) = metadata.get(COMPLETION_BILLING_DECISION) else {
        return Ok(None);
    };
    let Some(decision) = decision.as_object() else {
        return Err(DomainError::new(
            "async usage task has an invalid completion billing decision",
        ));
    };
    let version = decision
        .get("version")
        .and_then(Value::as_i64)
        .ok_or_else(|| DomainError::new("completion billing decision has no version"))?;
    if version != BILLING_CONTEXT_VERSION {
        return Err(DomainError::new(format!(
            "completion billing decision has unsupported version {version}"
        )));
    }
    if decision.get("billingOwner").and_then(Value::as_str) != Some("organization") {
        return Err(DomainError::new(
            "organization completion billing decision has no organization billing owner",
        ));
    }
    let billing_organization_id = decision
        .get("billingOrganizationId")
        .and_then(Value::as_i64)
        .filter(|value| *value > 0)
        .ok_or_else(|| {
            DomainError::new("completion billing decision has no positive billing organization")
        })?;
    let membership_subscription_id = non_empty(
        decision.get("membershipSubscriptionId").and_then(Value::as_str),
        "completion decision membership subscription",
    )?;
    let membership_seat_assignment_id = non_empty(
        decision
            .get("membershipSeatAssignmentId")
            .and_then(Value::as_str),
        "completion decision membership seat assignment",
    )?;
    let waived = decision
        .get("waived")
        .and_then(Value::as_bool)
        .ok_or_else(|| DomainError::new("completion billing decision has no waiver flag"))?;
    let waiver_reason = decision
        .get("waiverReason")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned);
    if waived
        && !waiver_reason
            .as_deref()
            .is_some_and(is_supported_completion_waiver_reason)
    {
        return Err(DomainError::new(
            "completion billing decision has an unsupported waiver reason",
        ));
    }
    decision
        .get("decidedAtEpochMillis")
        .and_then(Value::as_i64)
        .filter(|value| *value > 0)
        .ok_or_else(|| DomainError::new("completion billing decision has no decision time"))?;
    Ok(Some(PersistedCompletionBillingDecision {
        billing_organization_id,
        membership_subscription_id,
        membership_seat_assignment_id,
        waived,
        waiver_reason,
    }))
}

fn non_empty(value: Option<&str>, label: &str) -> DomainResult<String> {
    value
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
        .ok_or_else(|| DomainError::new(format!("async usage task is missing its {label}")))
}

fn is_supported_completion_waiver_reason(reason: &str) -> bool {
    matches!(
        reason,
        TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON | ACCOUNT_BILLING_DISABLED_WAIVER_REASON
    )
}

fn billing_admission_code(invocation: &Invocation) -> &'static str {
    match invocation.subject.billing_owner {
        BillingOwnerKind::Personal => "personal",
        BillingOwnerKind::Organization
            if invocation.charging.waived.as_deref()
                == Some(TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON) =>
        {
            "byok"
        }
        BillingOwnerKind::Organization
            if invocation.charging.waived.as_deref()
                == Some(ACCOUNT_BILLING_DISABLED_WAIVER_REASON) =>
        {
            "account_billing_disabled"
        }
        BillingOwnerKind::Organization => "credits",
    }
}

fn billing_mode_code(mode: &BillingMode) -> &'static str {
    match mode {
        BillingMode::Free => "free",
        BillingMode::ApiRequest => "api_request",
        BillingMode::Token => "token",
        BillingMode::ResultCount => "result_count",
        BillingMode::ItemCount => "item_count",
        BillingMode::Character => "character",
        BillingMode::AudioSecond => "audio_second",
        BillingMode::VideoSecond => "video_second",
        BillingMode::Storage => "storage",
        BillingMode::Bandwidth => "bandwidth",
        BillingMode::Composite => "composite",
        BillingMode::ExternalUsageLine => "external_usage_line",
    }
}
