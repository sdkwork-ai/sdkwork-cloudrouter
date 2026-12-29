//! Team-plan enterprise service availability gate (account-owned Credits).
//!
//! For organization billing traffic the commercial membership seat gate is
//! evaluated first by [`crate::application::TeamSeatAdmissionBillingSubjectResolver`].
//! After that admission, a billable team request must also have usable,
//! unreserved Token Bank Credits owned by the account domain. The decision is
//! deliberately independent of `acct_billing_policy` funding modes such as
//! postpaid, credit-line and overdraft: those modes cannot make a team plan
//! service-available on their own.
//!
//! Two explicit server-owned classifications may bypass the Credits gate, and
//! both still require an admitted membership seat:
//!
//! * [`BillingMode::Free`] — the server-side route classifier says the route
//!   never charges.
//! * [`ChargeMode::Byok`] from the account billing policy resolved by
//!   [`GatewayBillingStore::billing_policy`] for the server-resolved billing
//!   subject. `acct_billing_policy` can scope the row to a specific API key,
//!   user, organization, tenant or platform; the account service defines BYOK
//!   as "the caller brings its own upstream key; inference is not charged
//!   here". It is not read from the request body, a header, a missing estimate
//!   or a client-supplied field.
//!
//! No other account charge mode (prepaid balance, credit line, postpaid
//! invoice, plan allowance, free trial) bypasses the gate. Personal/consumer
//! traffic never enters this gate.

use std::sync::Arc;

use crate::application::invocation::{
    BillingMode, Invocation, InvocationError, InvocationErrorKind, InvocationFuture,
    InvocationInterceptor, ACCOUNT_BILLING_DISABLED_WAIVER_REASON,
};
use crate::domain::BillingOwnerKind;
use crate::ports::{GatewayBillingContext, GatewayBillingStore, TeamServiceCreditQuery};
use sdkwork_contract_service::ChargeMode;

use super::async_usage_registration::is_async_usage_registration_route;

/// Reason recorded on the invocation when the account billing policy
/// explicitly classifies the billing subject as BYOK. It uses the existing
/// `InvocationCharging::waived` non-charging channel so pricing settlement
/// records zero debit points and billing settlement releases without a hold or
/// ledger entry.
pub const TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON: &str = "account_billing_policy_byok";

/// Outcome of the server-owned team Credits decision.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TeamServiceCreditAdmission {
    /// Ordinary billable traffic, admitted only because usable Credits exist.
    CreditsAvailable,
    /// The account billing policy explicitly classifies the subject as BYOK:
    /// no Credits are needed and no hold or debit may be created.
    ByokExempt,
}

/// Typed outcome of the team credit availability gate.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TeamServiceCreditDenial {
    /// The organization has no usable, unreserved Token Bank Credits.
    Required { organization_id: i64 },
    /// The account-owned credit state could not be evaluated.
    Unavailable {
        organization_id: i64,
        message: String,
    },
}

impl TeamServiceCreditDenial {
    pub fn organization_id(&self) -> i64 {
        match self {
            Self::Required { organization_id }
            | Self::Unavailable {
                organization_id, ..
            } => *organization_id,
        }
    }

    pub fn message(&self) -> String {
        match self {
            Self::Required { organization_id } => format!(
                "organization {organization_id} team traffic requires usable Credits; no usable unreserved Token Bank Credits remain for this billing period"
            ),
            Self::Unavailable {
                organization_id,
                message,
            } => format!(
                "organization {organization_id} team credit availability is unavailable: {message}"
            ),
        }
    }

    pub fn invocation_error(self) -> InvocationError {
        let kind = match self {
            Self::Required { .. } => InvocationErrorKind::TeamCreditsRequired,
            Self::Unavailable { .. } => InvocationErrorKind::TeamCreditsUnavailable,
        };
        InvocationError::new(kind, self.message())
    }
}

/// Evaluates the account-owned usable Credit balance for a team organization.
///
/// `None` (no billing store wired) fails closed for organization traffic. The
/// store implementation is authoritative for the Token Bank lot subledger,
/// expiry and holds; this function never reads membership entitlement or a
/// second balance.
pub async fn check_team_service_credit(
    store: Option<&Arc<dyn GatewayBillingStore + Send + Sync>>,
    query: TeamServiceCreditQuery,
) -> Result<(), TeamServiceCreditDenial> {
    let Some(store) = store else {
        return Err(TeamServiceCreditDenial::Unavailable {
            organization_id: query.organization_id,
            message: "the team service credit availability store is not configured".to_owned(),
        });
    };
    match store.team_service_credit_usable_points(query).await {
        Ok(points) if points > 0 => Ok(()),
        Ok(_) => Err(TeamServiceCreditDenial::Required {
            organization_id: query.organization_id,
        }),
        Err(error) => Err(TeamServiceCreditDenial::Unavailable {
            organization_id: query.organization_id,
            message: error.to_string(),
        }),
    }
}

/// Whether the account billing policy's charge mode is the explicit
/// server-owned BYOK non-charging classification.
///
/// Only `ChargeMode::Byok` qualifies. Every other funding mode, including
/// postpaid invoice and credit-line, stays subject to the usable-Credits
/// requirement for team traffic.
pub fn account_charge_mode_is_explicit_byok(mode: ChargeMode) -> bool {
    matches!(mode, ChargeMode::Byok)
}

/// Resolves the account billing policy for the server-derived billing subject
/// and applies the team Credits gate to the result.
///
/// The account service owns the policy row (`acct_billing_policy`) and all of
/// its scope resolution. This function is the single decision point: it asks
/// the account port for the policy and only an explicit `ChargeMode::Byok`
/// skips Credits availability, holds and debits. Every other charge mode still
/// requires positive usable unreserved Credits. A missing store or a policy
/// read failure fails closed with the existing typed 503 denial.
pub async fn admit_team_service_credit(
    store: Option<&Arc<dyn GatewayBillingStore + Send + Sync>>,
    query: TeamServiceCreditQuery,
    billing_context: GatewayBillingContext,
) -> Result<TeamServiceCreditAdmission, TeamServiceCreditDenial> {
    let Some(store) = store else {
        return Err(TeamServiceCreditDenial::Unavailable {
            organization_id: query.organization_id,
            message: "the account billing policy and team credits store is not configured"
                .to_owned(),
        });
    };
    let policy = match store.billing_policy(billing_context).await {
        Ok(policy) => policy,
        Err(error) => {
            return Err(TeamServiceCreditDenial::Unavailable {
                organization_id: query.organization_id,
                message: format!("the account billing policy could not be resolved: {error}"),
            });
        }
    };
    if account_charge_mode_is_explicit_byok(policy.charge_mode) {
        return Ok(TeamServiceCreditAdmission::ByokExempt);
    }
    check_team_service_credit(Some(store), query)
        .await
        .map(|()| TeamServiceCreditAdmission::CreditsAvailable)
}

/// Whether the resolved organization subject carries membership team-seat
/// evidence. The seat resolver attaches it on success; this second check keeps
/// the seat-before-credits ordering intact for every caller of the credit gate.
pub fn organization_subject_has_seat_evidence(invocation: &Invocation) -> bool {
    invocation
        .subject
        .session_usage_attribution
        .as_ref()
        .is_some_and(|attribution| {
            attribution
                .membership_subscription_id
                .as_deref()
                .is_some_and(|value| !value.trim().is_empty())
                && attribution
                    .membership_seat_assignment_id
                    .as_deref()
                    .is_some_and(|value| !value.trim().is_empty())
        })
}

/// Whether a server-owned route billing classification explicitly grants a
/// non-charging request. Only the server's `BillingMode::Free` classification
/// qualifies; there is no client-controlled or estimate-based bypass.
pub fn route_classification_is_explicitly_non_charging(mode: &BillingMode) -> bool {
    matches!(mode, BillingMode::Free)
}

/// Whether every planned candidate account opted out of billing
/// (`ai_upstream_account.billing_enabled = false`). When true no route in the
/// plan can debit Token Bank, so organization traffic skips the usable-Credits
/// gate (the membership seat still had to pass). A mixed plan keeps the credits
/// gate because an enabled failover candidate could still be charged.
fn route_plan_excludes_billing(invocation: &Invocation) -> bool {
    invocation
        .routing
        .route_plan
        .as_ref()
        .is_some_and(|plan| {
            !plan.candidates.is_empty() && plan.candidates.iter().all(|candidate| !candidate.billing_enabled)
        })
}

/// Pipeline gate placed immediately after the server-side billing policy
/// classification and before route planning, pricing, precharge, holds or
/// dispatch.
pub struct TeamServiceCreditInterceptor {
    store: Option<Arc<dyn GatewayBillingStore + Send + Sync>>,
    async_usage_registration_active: bool,
}

impl TeamServiceCreditInterceptor {
    pub fn new(store: Option<Arc<dyn GatewayBillingStore + Send + Sync>>) -> Self {
        Self {
            store,
            async_usage_registration_active: false,
        }
    }

    /// Enables the persisted async-admission path for organization deferred
    /// creates. The runtime sets this only when the async usage registration
    /// interceptor is actually wired. Without it an organization deferred POST
    /// stays fail-closed.
    pub fn with_async_usage_registration(mut self, active: bool) -> Self {
        self.async_usage_registration_active = active;
        self
    }
}

impl InvocationInterceptor for TeamServiceCreditInterceptor {
    fn name(&self) -> &str {
        "team_service_credit"
    }

    fn before<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            if invocation.subject.billing_owner != BillingOwnerKind::Organization {
                // Personal/consumer traffic is unaffected by the team-plan gate.
                return Ok(());
            }
            let organization_id = invocation.subject.billing_organization_id;
            if organization_id <= 0 {
                return Err(InvocationError::new(
                    InvocationErrorKind::TeamSeatUnavailable,
                    "organization team traffic has no resolved billing organization",
                ));
            }
            if !organization_subject_has_seat_evidence(invocation) {
                // No membership seat evidence -> deny before considering Credits,
                // even when the organization wallet is funded.
                return Err(InvocationError::new(
                    InvocationErrorKind::TeamSeatRequired,
                    format!(
                        "organization {organization_id} team traffic requires an active membership team seat"
                    ),
                ));
            }
            if route_classification_is_explicitly_non_charging(&invocation.billing.mode) {
                if !is_async_usage_registration_route(invocation) {
                    // Explicit server-owned non-charging management route
                    // (file/upload/assistant/container/vector-store writes,
                    // cancels, reads): the membership seat still had to pass,
                    // but the request never charges, so no Credits/BYOK gate
                    // applies. This includes legitimate Free POSTs that are not
                    // deferred creates.
                    return Ok(());
                }
                // A deferred/Free async create is only admissible when that
                // registration interceptor is actually wired to persist the
                // server-resolved billing context. It must still pass the
                // ordinary Credits/BYOK gate before provider dispatch:
                // deferring the charge is not a credit exemption.
                if !self.async_usage_registration_active {
                    return Err(InvocationError::new(
                        InvocationErrorKind::TeamCreditsRequired,
                        "organization deferred or asynchronous usage is not admitted without a persisted team billing context",
                    ));
                }
            }
            if route_plan_excludes_billing(invocation) {
                // Every routable account is non-billing: no Token Bank debit or
                // customer charge can occur, so no usable Credits are required.
                // The waiver was installed by account resolution; keep it if a
                // policy/route waiver already claimed the invocation.
                if invocation.charging.waived.is_none() {
                    invocation.charging.waived =
                        Some(ACCOUNT_BILLING_DISABLED_WAIVER_REASON.to_owned());
                }
                return Ok(());
            }
            let billing_context = crate::application::invocation::billing_context(invocation);
            match admit_team_service_credit(
                self.store.as_ref(),
                TeamServiceCreditQuery {
                    tenant_id: invocation.subject.tenant_id,
                    organization_id,
                },
                billing_context,
            )
            .await
            .map_err(TeamServiceCreditDenial::invocation_error)?
            {
                TeamServiceCreditAdmission::CreditsAvailable => Ok(()),
                TeamServiceCreditAdmission::ByokExempt => {
                    // Explicit server-owned BYOK classification: skip every
                    // Credit hold/debit for this team request. `waived` is the
                    // existing non-charging channel consumed by pricing and
                    // billing settlement; the seat was already required above.
                    invocation.charging.waived =
                        Some(TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON.to_owned());
                    Ok(())
                }
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;
    use std::sync::Arc;
    use std::sync::Mutex;
    use std::sync::atomic::{AtomicUsize, Ordering};

    use axum::http::{HeaderValue, Method};
    use serde_json::json;

    use super::{
        TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON, TeamServiceCreditInterceptor,
        account_charge_mode_is_explicit_byok, route_classification_is_explicitly_non_charging,
        route_plan_excludes_billing,
    };
    use crate::application::AuthenticatedApiKeyContext;
    use crate::application::invocation::{
        ACCOUNT_BILLING_DISABLED_WAIVER_REASON, AccountBillingMode, BillingMode,
        BillingPolicyInterceptor, BillingSettlementInterceptor, BillingTransactionInterceptor,
        Invocation, InvocationBilling, InvocationBody, InvocationErrorKind, InvocationInterceptor,
        InvocationRequest, InvocationResource, InvocationRouteCandidate,
        InvocationRouteCandidateKind, InvocationRoutePlan, InvocationSubject,
    };
    use crate::application::{
        InvocationClassificationRequest, InvocationResourceClassifier, OpenAiResourceClassifier,
    };
    use crate::domain::{
        AiRouteModelRequirement, BillingMeter, BillingOwnerKind, DomainError, ProviderAuthProfile,
        RoutingCapability,
    };
    use crate::ports::{
        BillingSubjectSource, CustomerChargeMode, GatewayBillingAmount, GatewayBillingContext,
        GatewayBillingFuture, GatewayBillingSettlementMode, GatewayBillingStore,
        RechargeSettingsModel, ResolvedBillingSubject, TeamSeatAdmission,
    };
    use sdkwork_contract_service::{BillingPolicyParams, ChargeMode};

    const TENANT_ID: i64 = 100_001;
    const ORGANIZATION_ID: i64 = 3001;

    struct FakeCreditStore {
        usable_points: i64,
        usable_calls: AtomicUsize,
        policy_calls: AtomicUsize,
        settled_calls: AtomicUsize,
        charge_mode: Mutex<CustomerChargeMode>,
        account_charge_mode: Mutex<ChargeMode>,
        policy_error: Mutex<Option<String>>,
        last_policy_context: Mutex<Option<GatewayBillingContext>>,
    }

    impl FakeCreditStore {
        fn with_usable(usable_points: i64) -> Self {
            Self {
                usable_points,
                usable_calls: AtomicUsize::new(0),
                policy_calls: AtomicUsize::new(0),
                settled_calls: AtomicUsize::new(0),
                charge_mode: Mutex::new(CustomerChargeMode::PrepaidAdjustment),
                account_charge_mode: Mutex::new(ChargeMode::PrepaidBalance),
                policy_error: Mutex::new(None),
                last_policy_context: Mutex::new(None),
            }
        }

        fn with_charge_modes(
            charge_mode: CustomerChargeMode,
            account_charge_mode: ChargeMode,
        ) -> Self {
            let store = Self::with_usable_and_policy(0, account_charge_mode);
            *store.charge_mode.lock().expect("charge mode") = charge_mode;
            store
        }

        fn with_policy(account_charge_mode: ChargeMode) -> Self {
            Self::with_usable_and_policy(0, account_charge_mode)
        }

        fn with_usable_and_policy(usable_points: i64, account_charge_mode: ChargeMode) -> Self {
            let store = Self::with_usable(usable_points);
            *store
                .account_charge_mode
                .lock()
                .expect("account charge mode") = account_charge_mode;
            store
        }

        fn with_policy_error(message: &str) -> Self {
            let store = Self::with_usable(0);
            *store.policy_error.lock().expect("policy error") = Some(message.to_owned());
            store
        }

        fn usable_calls(&self) -> usize {
            self.usable_calls.load(Ordering::SeqCst)
        }

        fn policy_calls(&self) -> usize {
            self.policy_calls.load(Ordering::SeqCst)
        }

        fn settled_calls(&self) -> usize {
            self.settled_calls.load(Ordering::SeqCst)
        }

        fn last_policy_context(&self) -> Option<GatewayBillingContext> {
            self.last_policy_context
                .lock()
                .expect("policy context")
                .clone()
        }
    }

    impl GatewayBillingStore for FakeCreditStore {
        fn customer_charge_mode<'a>(
            &'a self,
            _context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, CustomerChargeMode> {
            let mode = *self.charge_mode.lock().expect("charge mode");
            Box::pin(async move { Ok(mode) })
        }

        fn load_cash_to_points_settings<'a>(
            &'a self,
            _context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, RechargeSettingsModel> {
            Box::pin(async {
                Ok(RechargeSettingsModel {
                    base_currency_code: "CNY".to_owned(),
                    base_points_per_cny: "1".to_owned(),
                    currency_to_cny_rates: BTreeMap::new(),
                })
            })
        }

        fn precharge_hold<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _amount: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, String> {
            Box::pin(async { Err(DomainError::new("unexpected precharge hold")) })
        }

        fn settle_hold<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _hold_id: String,
            _actual: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected settle hold")) })
        }

        fn release_hold<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _hold_id: String,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected release hold")) })
        }

        fn precharge<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _amount: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected precharge")) })
        }

        fn refund<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _reserved: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected refund")) })
        }

        fn charge_postpaid<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _actual: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected postpaid charge")) })
        }

        fn billing_policy<'a>(
            &'a self,
            context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, BillingPolicyParams> {
            self.policy_calls.fetch_add(1, Ordering::SeqCst);
            *self.last_policy_context.lock().expect("policy context") = Some(context);
            let error = self.policy_error.lock().expect("policy error").clone();
            let charge_mode = *self
                .account_charge_mode
                .lock()
                .expect("account charge mode");
            Box::pin(async move {
                if let Some(message) = error {
                    return Err(DomainError::new(message));
                }
                Ok(BillingPolicyParams {
                    charge_mode,
                    ..BillingPolicyParams::default()
                })
            })
        }

        fn mark_usage_settled<'a>(
            &'a self,
            _context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, ()> {
            self.settled_calls.fetch_add(1, Ordering::SeqCst);
            Box::pin(async { Ok(()) })
        }

        fn team_service_credit_usable_points<'a>(
            &'a self,
            _query: crate::ports::TeamServiceCreditQuery,
        ) -> GatewayBillingFuture<'a, i64> {
            self.usable_calls.fetch_add(1, Ordering::SeqCst);
            let usable = self.usable_points;
            Box::pin(async move { Ok(usable) })
        }
    }

    fn context() -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            tenant_id: TENANT_ID,
            organization_id: 0,
            user_id: 42,
            api_key_id: 100,
            api_key_name_snapshot: "Team key".to_owned(),
            group_id: 200,
            group_code: "standard-group".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        }
    }

    fn subject(with_seat_evidence: bool) -> InvocationSubject {
        let mut subject = InvocationSubject::from_api_key_context(context());
        let mut resolved = ResolvedBillingSubject::team(
            ORGANIZATION_ID,
            Some("Team".to_owned()),
            BillingSubjectSource::KeyBound,
        );
        if with_seat_evidence {
            resolved = resolved.with_team_seat_admission(TeamSeatAdmission {
                subscription_id: "subscription-1".to_owned(),
                seat_assignment_id: "seat-1".to_owned(),
                seat_no: 1,
                subscription_status: "active".to_owned(),
                organization_member_id: Some("org-member-1".to_owned()),
            });
        }
        subject.apply_billing_resolution(&resolved);
        subject
    }

    fn team_invocation(with_seat_evidence: bool) -> Invocation {
        Invocation::new(
            InvocationRequest::new(Method::POST, "/v1/chat/completions")
                .with_request_id("team-credit-gate")
                .with_body(InvocationBody::json(json!({
                    "model": "test-model",
                    "messages": [{"role": "user", "content": "hello"}]
                }))),
            subject(with_seat_evidence),
            InvocationResource::model_call(
                "openai/model/chat_completions",
                "openai.chat_completions",
                RoutingCapability::Chat,
                AiRouteModelRequirement::Required,
            ),
            InvocationBilling::composite(BillingMeter::LlmInputToken),
        )
    }

    fn interceptor(store: &Arc<FakeCreditStore>) -> TeamServiceCreditInterceptor {
        let store: Arc<dyn GatewayBillingStore + Send + Sync> = store.clone();
        TeamServiceCreditInterceptor::new(Some(store))
    }

    fn route_candidate(billing_enabled: bool) -> InvocationRouteCandidate {
        InvocationRouteCandidate {
            kind: InvocationRouteCandidateKind::Model,
            supplier_code: "openai".to_owned(),
            account_id: 9001,
            account_group_id: Some(200),
            account_group_code: Some("standard-group".to_owned()),
            pricing_plan_code: Some("standard".to_owned()),
            api_code: "openai.chat_completions".to_owned(),
            catalog_key: Some("openai/test-model".to_owned()),
            requested_model: Some("test-model".to_owned()),
            provider_model: Some("test-model".to_owned()),
            supplier_type: None,
            region_code: "global".to_owned(),
            credential_id: None,
            credential_rotation: None,
            base_url: Some("https://provider.example".to_owned()),
            secret_ref: None,
            auth_profile: ProviderAuthProfile::default(),
            timeout_ms: None,
            retry_policy: None,
            billing_mode: AccountBillingMode::Prepay,
            billing_enabled,
            mock_enabled: false,
            circuit_failure_threshold: None,
        }
    }

    fn team_async_creation(with_seat_evidence: bool) -> Invocation {
        let mut invocation = team_invocation(with_seat_evidence);
        invocation.request = InvocationRequest::new(Method::POST, "/v1/batches")
            .with_request_id("team-async-create-gate")
            .with_body(InvocationBody::json(json!({
                "input_file_id": "file-1",
                "endpoint": "/v1/chat/completions"
            })));
        invocation.resource.api_code = "openai.batches".to_owned();
        invocation.billing = crate::application::InvocationBilling::free();
        invocation
    }

    /// Builds a team invocation for a server-classified non-deferred Free POST
    /// using the real classifier and billing policy rather than a manual mode.
    async fn team_free_management_invocation(path: &str, body: serde_json::Value) -> Invocation {
        let classification = OpenAiResourceClassifier
            .classify(&InvocationClassificationRequest::new(Method::POST, path))
            .unwrap_or_else(|error| panic!("{path} classification: {error:?}"));
        let (resource, _classification_billing, routing) = classification.into_parts();
        let mut invocation = team_invocation(true);
        invocation.request = InvocationRequest::new(Method::POST, path)
            .with_request_id("team-free-management-gate")
            .with_body(InvocationBody::json(body));
        invocation.resource = resource;
        invocation.routing = routing;
        BillingPolicyInterceptor
            .before(&mut invocation)
            .await
            .expect("billing policy");
        assert_eq!(
            BillingMode::Free,
            invocation.billing.mode,
            "POST {path} must be server-classified Free"
        );
        invocation
    }

    #[test]
    fn only_the_server_free_classification_is_explicitly_non_charging() {
        assert!(route_classification_is_explicitly_non_charging(
            &BillingMode::Free
        ));
        for mode in [
            BillingMode::ApiRequest,
            BillingMode::Token,
            BillingMode::ResultCount,
            BillingMode::ItemCount,
            BillingMode::Character,
            BillingMode::AudioSecond,
            BillingMode::VideoSecond,
            BillingMode::Storage,
            BillingMode::Bandwidth,
            BillingMode::Composite,
            BillingMode::ExternalUsageLine,
        ] {
            assert!(
                !route_classification_is_explicitly_non_charging(&mode),
                "{mode:?} must remain credit-gated"
            );
        }
    }

    #[test]
    fn route_plan_excludes_billing_only_when_every_candidate_disables_billing() {
        let mut invocation = team_invocation(true);
        assert!(!route_plan_excludes_billing(&invocation));
        invocation.routing.route_plan = Some(InvocationRoutePlan::new(vec![route_candidate(false)]));
        assert!(route_plan_excludes_billing(&invocation));
        invocation.routing.route_plan = Some(InvocationRoutePlan::new(vec![
            route_candidate(false),
            route_candidate(true),
        ]));
        assert!(!route_plan_excludes_billing(&invocation));
        invocation.routing.route_plan = Some(InvocationRoutePlan::new(Vec::new()));
        assert!(!route_plan_excludes_billing(&invocation));
    }

    #[tokio::test]
    async fn non_billing_account_route_skips_team_credits_and_records_a_zero_charge() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_invocation(true);
        invocation.routing.route_plan = Some(InvocationRoutePlan::new(vec![route_candidate(false)]));
        interceptor(&store)
            .before(&mut invocation)
            .await
            .expect("a non-billing account route must not require usable Credits");
        assert_eq!(0, store.policy_calls());
        assert_eq!(0, store.usable_calls());
        assert_eq!(
            Some(ACCOUNT_BILLING_DISABLED_WAIVER_REASON),
            invocation.charging.waived.as_deref()
        );

        BillingTransactionInterceptor::new(store.clone())
            .before(&mut invocation)
            .await
            .expect("waived non-billing call must not precharge or create a hold");
        assert!(invocation.charging.hold_id.is_none());
        assert!(invocation.charging.reserved_amount.is_none());
        assert!(invocation.charging.billing_wallet_id.is_none());

        BillingSettlementInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .expect("waived non-billing call must settle without a customer charge");
        assert!(invocation.charging.settled);
        assert_eq!(1, store.settled_calls());
    }

    #[tokio::test]
    async fn non_billing_account_override_skips_precharge_and_settles_without_a_debit() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_invocation(true);
        invocation.charging.waived = Some(ACCOUNT_BILLING_DISABLED_WAIVER_REASON.to_owned());
        BillingTransactionInterceptor::new(store.clone())
            .before(&mut invocation)
            .await
            .expect("account billing disabled waiver never needs a precharge");
        assert!(invocation.charging.hold_id.is_none());
        assert!(invocation.charging.reserved_amount.is_none());
        BillingSettlementInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .expect("account billing disabled waiver settles without a debit");
        assert!(invocation.charging.settled);
        assert_eq!(1, store.settled_calls());
    }

    #[test]
    fn only_account_byok_charge_mode_is_an_explicit_credit_exemption() {
        assert!(account_charge_mode_is_explicit_byok(ChargeMode::Byok));
        for mode in [
            ChargeMode::PrepaidBalance,
            ChargeMode::CreditLine,
            ChargeMode::PostpaidInvoice,
            ChargeMode::PlanAllowance,
            ChargeMode::FreeTrial,
        ] {
            assert!(
                !account_charge_mode_is_explicit_byok(mode),
                "{mode:?} must remain credit-gated"
            );
        }
    }

    #[tokio::test]
    async fn team_with_zero_usable_credits_is_rejected_before_holds_or_settlement() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_invocation(true);
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("a zero-Credit team request must be rejected");
        assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
        assert_eq!("team_credits_required", error.kind.code());
        assert_eq!("permission_error", error.kind.openai_error_type());
        assert_eq!(1, store.usable_calls());
        assert_eq!(1, store.policy_calls());
        // Rejected before any precharge hold or settlement state exists.
        assert!(invocation.charging.hold_id.is_none());
        assert!(invocation.charging.reserved_amount.is_none());
        assert!(!invocation.charging.settled);
    }

    #[tokio::test]
    async fn a_balance_entirely_reserved_by_holds_is_not_usable_credit() {
        // The account query returns 0 usable points when every remaining lot
        // amount is held (reserved_amount); remaining_amount is unreserved.
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_invocation(true);
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("reserved-only Credits must not admit a new billable request");
        assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
        assert_eq!(1, store.usable_calls());
        assert_eq!(1, store.policy_calls());
        assert!(invocation.charging.hold_id.is_none());
    }

    #[tokio::test]
    async fn positive_usable_credits_admit_the_team_request() {
        let store = Arc::new(FakeCreditStore::with_usable(1));
        let mut invocation = team_invocation(true);
        interceptor(&store)
            .before(&mut invocation)
            .await
            .expect("one usable unreserved Credit must admit team traffic");
        assert_eq!(1, store.usable_calls());
        assert_eq!(1, store.policy_calls());
    }

    #[tokio::test]
    async fn personal_traffic_never_queries_or_gates_on_team_credits() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = Invocation::new(
            InvocationRequest::new(Method::POST, "/v1/chat/completions")
                .with_request_id("personal-credit-gate"),
            InvocationSubject::from_api_key_context(AuthenticatedApiKeyContext {
                organization_id: ORGANIZATION_ID,
                ..context()
            }),
            InvocationResource::model_call(
                "openai/model/chat_completions",
                "openai.chat_completions",
                RoutingCapability::Chat,
                AiRouteModelRequirement::Required,
            ),
            InvocationBilling::composite(BillingMeter::LlmInputToken),
        );
        assert_eq!(BillingOwnerKind::Personal, invocation.subject.billing_owner);
        interceptor(&store)
            .before(&mut invocation)
            .await
            .expect("personal traffic must be unchanged");
        assert_eq!(0, store.usable_calls());
        assert_eq!(0, store.policy_calls());
    }

    #[tokio::test]
    async fn no_team_seat_is_denied_even_when_the_wallet_has_credits() {
        let store = Arc::new(FakeCreditStore::with_usable(1_000_000));
        let mut invocation = team_invocation(false);
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("the membership seat must be required before Credits are considered");
        assert_eq!(InvocationErrorKind::TeamSeatRequired, error.kind);
        assert_eq!("team_seat_required", error.kind.code());
        assert_eq!(0, store.usable_calls());
        assert_eq!(0, store.policy_calls());
    }

    #[tokio::test]
    async fn explicit_server_non_charging_classification_skips_credit_consumption() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_invocation(true);
        invocation.billing.mode = BillingMode::Free;
        invocation.request.method = Method::GET;
        interceptor(&store)
            .before(&mut invocation)
            .await
            .expect("an explicitly non-charging server classification may bypass Credits");
        assert_eq!(0, store.usable_calls());
        assert_eq!(0, store.policy_calls());
        assert!(invocation.charging.hold_id.is_none());
    }

    #[tokio::test]
    async fn deferred_async_free_post_is_failed_closed_without_registration() {
        let store = Arc::new(FakeCreditStore::with_usable(100));
        let mut invocation = team_async_creation(true);
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("a deferred organization create must not pass without async registration");
        assert_eq!(error.kind, InvocationErrorKind::TeamCreditsRequired);
        assert_eq!(0, store.usable_calls());
        assert_eq!(0, store.policy_calls());
        assert!(invocation.charging.hold_id.is_none());
    }

    #[tokio::test]
    async fn organization_free_management_posts_pass_with_seat_and_credits() {
        let store = Arc::new(FakeCreditStore::with_usable(100));
        for (path, body) in [
            ("/v1/files", json!({})),
            ("/v1/uploads", json!({})),
            ("/v1/vector_stores", json!({"name": "docs"})),
            ("/v1/batches/batch-1/cancel", json!({})),
            ("/v1/threads", json!({})),
            ("/v1/threads/thread-1/runs/run-1/cancel", json!({})),
            ("/v1/responses/resp-1/cancel", json!({})),
            ("/v1/assistants", json!({})),
            ("/v1/containers", json!({})),
        ] {
            let mut invocation = team_free_management_invocation(path, body).await;
            interceptor(&store)
                .with_async_usage_registration(true)
                .before(&mut invocation)
                .await
                .unwrap_or_else(|error| panic!("POST {path} must be admitted: {error:?}"));
            assert_eq!(0, store.policy_calls(), "{path}");
            assert_eq!(0, store.usable_calls(), "{path}");
            assert!(invocation.charging.hold_id.is_none(), "{path}");
        }
    }

    #[tokio::test]
    async fn organization_free_management_posts_pass_with_seat_and_account_byok() {
        let store = Arc::new(FakeCreditStore::with_policy(ChargeMode::Byok));
        for (path, body) in [
            ("/v1/files", json!({})),
            ("/v1/uploads", json!({})),
            ("/v1/vector_stores", json!({"name": "docs"})),
            ("/v1/batches/batch-1/cancel", json!({})),
            ("/v1/threads", json!({})),
            ("/v1/threads/thread-1/runs/run-1/cancel", json!({})),
            ("/v1/responses/resp-1/cancel", json!({})),
            ("/v1/assistants", json!({})),
            ("/v1/containers", json!({})),
        ] {
            let mut invocation = team_free_management_invocation(path, body).await;
            interceptor(&store)
                .before(&mut invocation)
                .await
                .unwrap_or_else(|error| panic!("POST {path} with BYOK must be admitted: {error:?}"));
            assert_eq!(0, store.policy_calls(), "{path}");
            assert_eq!(0, store.usable_calls(), "{path}");
            assert!(
                invocation.charging.waived.is_none(),
                "a server-classified Free management route needs no BYOK waiver: {path}"
            );
        }
    }

    #[tokio::test]
    async fn client_supplied_custom_model_or_waiver_fields_cannot_spoof_exemption() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_invocation(true);
        invocation.billing.mode = BillingMode::ApiRequest;
        invocation.request.headers.insert(
            "x-sdkwork-billing-exemption",
            HeaderValue::from_static("custom_model"),
        );
        invocation
            .request
            .headers
            .insert("x-sdkwork-byok", HeaderValue::from_static("true"));
        invocation.request.body = InvocationBody::json(json!({
            "model": "test-model",
            "custom_model": true,
            "byok": true,
            "waived": true,
            "billing_exempt": true,
            "messages": []
        }));
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("client fields must never create an exemption");
        assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
        assert_eq!(1, store.usable_calls());
        assert_eq!(1, store.policy_calls());
    }

    #[tokio::test]
    async fn postpaid_or_credit_line_policy_cannot_bypass_team_zero_credits() {
        for account_policy in [ChargeMode::PostpaidInvoice, ChargeMode::CreditLine] {
            let store = Arc::new(FakeCreditStore::with_charge_modes(
                CustomerChargeMode::Postpaid,
                account_policy,
            ));
            let mut invocation = team_invocation(true);
            invocation.charging.charge_mode = CustomerChargeMode::Postpaid;
            let error = interceptor(&store)
                .before(&mut invocation)
                .await
                .expect_err("postpaid/credit-line policy must not bypass the team Credit gate");
            assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
            assert_eq!(1, store.usable_calls(), "{account_policy:?}");
            assert_eq!(1, store.policy_calls(), "{account_policy:?}");
            assert!(invocation.charging.waived.is_none());
        }
    }

    #[tokio::test]
    async fn an_unavailable_credit_store_fails_closed_with_typed_503_kind() {
        let interceptor = TeamServiceCreditInterceptor::new(None);
        let mut invocation = team_invocation(true);
        let error = interceptor
            .before(&mut invocation)
            .await
            .expect_err("a missing account credit store must fail closed");
        assert_eq!(InvocationErrorKind::TeamCreditsUnavailable, error.kind);
        assert_eq!("team_credits_unavailable", error.kind.code());
        assert_eq!("server_error", error.kind.openai_error_type());
    }

    #[tokio::test]
    async fn account_byok_policy_with_zero_credits_and_valid_seat_is_exempt() {
        let store = Arc::new(FakeCreditStore::with_policy(ChargeMode::Byok));
        let mut invocation = team_invocation(true);
        interceptor(&store)
            .before(&mut invocation)
            .await
            .expect("a server-owned account BYOK policy must admit with zero usable Credits");
        assert_eq!(1, store.policy_calls());
        assert_eq!(0, store.usable_calls());
        assert_eq!(
            Some(TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON),
            invocation.charging.waived.as_deref()
        );
        assert!(invocation.charging.hold_id.is_none());
        assert!(invocation.charging.reserved_amount.is_none());
        assert!(!invocation.charging.settled);
        let context = store.last_policy_context().expect("policy context");
        assert_eq!(context.tenant_id, TENANT_ID);
        assert_eq!(context.organization_id, ORGANIZATION_ID);
        assert_eq!(context.user_id, 42);
        assert_eq!(context.api_key_id, Some(100));
        assert_eq!(context.billing_owner, BillingOwnerKind::Organization);
    }

    #[tokio::test]
    async fn account_byok_policy_still_requires_a_membership_seat() {
        let store = Arc::new(FakeCreditStore::with_policy(ChargeMode::Byok));
        let mut invocation = team_invocation(false);
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("BYOK may skip Credits but never the membership seat");
        assert_eq!(InvocationErrorKind::TeamSeatRequired, error.kind);
        assert_eq!(0, store.policy_calls());
        assert_eq!(0, store.usable_calls());
        assert!(invocation.charging.waived.is_none());
    }

    #[tokio::test]
    async fn every_non_byok_account_charge_mode_still_requires_usable_credits() {
        for policy in [
            ChargeMode::PrepaidBalance,
            ChargeMode::CreditLine,
            ChargeMode::PostpaidInvoice,
            ChargeMode::PlanAllowance,
            ChargeMode::FreeTrial,
        ] {
            let store = Arc::new(FakeCreditStore::with_policy(policy));
            let mut invocation = team_invocation(true);
            let error = interceptor(&store)
                .before(&mut invocation)
                .await
                .expect_err("ordinary billable traffic must still fail closed at zero Credits");
            assert_eq!(
                InvocationErrorKind::TeamCreditsRequired,
                error.kind,
                "{policy:?}"
            );
            assert_eq!(1, store.usable_calls(), "{policy:?}");
            assert_eq!(1, store.policy_calls(), "{policy:?}");
            assert!(invocation.charging.waived.is_none(), "{policy:?}");
        }
    }

    #[tokio::test]
    async fn account_policy_resolution_failure_fails_closed() {
        let store = Arc::new(FakeCreditStore::with_policy_error(
            "account billing policy store unavailable",
        ));
        let mut invocation = team_invocation(true);
        let error = interceptor(&store)
            .before(&mut invocation)
            .await
            .expect_err("a failed account policy lookup must not admit team traffic");
        assert_eq!(InvocationErrorKind::TeamCreditsUnavailable, error.kind);
        assert_eq!("team_credits_unavailable", error.kind.code());
        assert_eq!(1, store.policy_calls());
        assert_eq!(0, store.usable_calls());
        assert!(invocation.charging.waived.is_none());
    }

    #[tokio::test]
    async fn exempt_byok_request_skips_precharge_and_settles_without_a_debit() {
        let store = Arc::new(FakeCreditStore::with_policy(ChargeMode::Byok));
        let mut invocation = team_invocation(true);
        interceptor(&store)
            .before(&mut invocation)
            .await
            .expect("BYOK gate");
        assert!(invocation.billing.settlement_required);

        BillingTransactionInterceptor::new(store.clone())
            .before(&mut invocation)
            .await
            .expect("waived BYOK must not need a precharge quote, hold or wallet lookup");
        assert!(invocation.charging.hold_id.is_none());
        assert!(invocation.charging.reserved_amount.is_none());
        assert!(invocation.charging.billing_wallet_id.is_none());
        assert!(invocation.charging.points_settings.is_none());

        BillingSettlementInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .expect("waived BYOK must settle without a customer charge");
        assert!(invocation.charging.settled);
        assert_eq!(1, store.settled_calls());
    }

    #[tokio::test]
    async fn waived_async_team_usage_is_marked_settled_and_not_debited() {
        let store = Arc::new(FakeCreditStore::with_policy(ChargeMode::Byok));
        let mut invocation = team_invocation(true);
        invocation.charging.waived = Some(TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON.to_owned());
        invocation.charging.settlement_mode = GatewayBillingSettlementMode::Asynchronous;
        BillingSettlementInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .expect("waived async usage must release without a charge");
        assert!(invocation.charging.settled);
        assert_eq!(1, store.settled_calls());
        assert!(invocation.charging.reserved_amount.is_none());
    }

    #[tokio::test]
    async fn async_registration_enabled_still_requires_credits_before_dispatch() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let mut invocation = team_async_creation(true);
        let error = interceptor(&store)
            .with_async_usage_registration(true)
            .before(&mut invocation)
            .await
            .expect_err("a zero-Credit deferred team job must not reach provider dispatch");
        assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
        assert_eq!(1, store.policy_calls());
        assert_eq!(1, store.usable_calls());
        assert!(invocation.charging.hold_id.is_none());
        assert!(invocation.charging.reserved_amount.is_none());
        assert!(invocation.charging.waived.is_none());
    }

    #[tokio::test]
    async fn async_registration_enabled_admits_credit_backed_deferred_team_create() {
        let store = Arc::new(FakeCreditStore::with_usable(1));
        let mut invocation = team_async_creation(true);
        interceptor(&store)
            .with_async_usage_registration(true)
            .before(&mut invocation)
            .await
            .expect("credits-backed deferred team create is admissible");
        assert_eq!(1, store.policy_calls());
        assert_eq!(1, store.usable_calls());
        assert!(invocation.charging.waived.is_none());
        assert!(invocation.charging.hold_id.is_none());
    }

    #[tokio::test]
    async fn async_registration_enabled_admits_server_byok_deferred_team_create() {
        let store = Arc::new(FakeCreditStore::with_policy(ChargeMode::Byok));
        let mut invocation = team_async_creation(true);
        interceptor(&store)
            .with_async_usage_registration(true)
            .before(&mut invocation)
            .await
            .expect("server BYOK deferred team create is admissible");
        assert_eq!(1, store.policy_calls());
        assert_eq!(0, store.usable_calls());
        assert_eq!(
            Some(TEAM_BYOK_ACCOUNT_POLICY_WAIVER_REASON),
            invocation.charging.waived.as_deref()
        );
    }

    #[tokio::test]
    async fn async_registration_enabled_does_not_admit_a_billable_management_post() {
        let store = Arc::new(FakeCreditStore::with_usable(0));
        let path = "/v1/vector_stores/vs_1/search";
        let classification = OpenAiResourceClassifier
            .classify(&InvocationClassificationRequest::new(Method::POST, path))
            .expect("classify billable management post");
        let (resource, _classification_billing, routing) = classification.into_parts();
        let mut invocation = team_invocation(true);
        invocation.request = InvocationRequest::new(Method::POST, path)
            .with_request_id("billable-management-post")
            .with_body(InvocationBody::json(json!({"query": "hi"})));
        invocation.resource = resource;
        invocation.routing = routing;
        BillingPolicyInterceptor
            .before(&mut invocation)
            .await
            .expect("billing policy");
        assert_ne!(
            BillingMode::Free,
            invocation.billing.mode,
            "vector-store search is billable, not a Free management route"
        );
        let error = interceptor(&store)
            .with_async_usage_registration(true)
            .before(&mut invocation)
            .await
            .expect_err("a billable management POST must stay credit-gated");
        assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
        assert_eq!(1, store.policy_calls());
        assert_eq!(1, store.usable_calls());
    }
}
