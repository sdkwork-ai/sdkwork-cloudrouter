//! Behavioral coverage for organization/team asynchronous usage billing.
//!
//! Every completion test drives the real `AsyncUsageTaskWorker` and
//! `ReplayAsyncUsageSettler`; only the account/membership store and the
//! upstream poll result are fakes. The create gate is the real
//! `TeamServiceCreditInterceptor` and the task row is produced by the real
//! `AsyncUsageRegistrationInterceptor`.

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use axum::http::Method;
use chrono::{Duration, Utc};
use sdkwork_cloudrouter_router_service::application::{
    AsyncUsagePoll, AsyncUsagePollFuture, AsyncUsageRegistrationInterceptor, AsyncUsageSettler,
    AsyncUsageTaskExecutor, AsyncUsageTaskWorker, BillingMode, BillingPolicyInterceptor, Invocation,
    InvocationAccount, InvocationBilling, InvocationBody, InvocationClassificationRequest,
    InvocationDispatch, InvocationErrorKind, InvocationInterceptor, InvocationRequest,
    InvocationResourceClassifier, InvocationSubject, OpenAiResourceClassifier,
    ReplayAsyncUsageSettler, TeamServiceCreditInterceptor,
};
use sdkwork_cloudrouter_router_service::domain::{
    AiModel, AsyncUsageTask, AsyncUsageTaskKind, BillingMeter, BillingOwnerKind, DecimalValue,
    GatewayApiKey, ModelPrice, ModelUpstreamRoute, ModelVendor, ModelVendorDefinition, Money,
    PriceSide, PricingPlan, PricingRateMetadata, PricingRateVariant, ProviderAuthProfile,
    UpstreamAccountGroup, UpstreamAccountRoute,
};
use sdkwork_cloudrouter_router_service::infrastructure::{
    InMemoryAsyncUsageTaskStore, InMemoryPricingCatalog,
};
use sdkwork_cloudrouter_router_service::ports::{
    AsyncUsageTaskStore, CustomerChargeMode, GatewayBillingAmount, GatewayBillingContext,
    GatewayBillingFuture, GatewayBillingSettlementMode, GatewayBillingStore, GatewayUsageAttribution,
    GatewayUsageRecordCommand, GatewayUsageRecordFuture, GatewayUsageRecorder, RechargeSettingsModel,
    TeamSeatAdmission, TeamSeatAdmissionRequest, TeamServiceCreditQuery,
};
use serde_json::{json, Value};
use sdkwork_contract_service::{BillingPolicyParams, ChargeMode};

const CATALOG_KEY: &str = "openai/gpt-4o";
const TENANT_ID: i64 = 10;
const ORGANIZATION_ID: i64 = 20;
const USER_ID: i64 = 30;
const API_KEY_ID: i64 = 100;
const ACCOUNT_GROUP_ID: i64 = 10;
const ACCOUNT_ID: i64 = 3001;
const SUBSCRIPTION_ID: &str = "subscription-team-1";
const SEAT_ASSIGNMENT_ID: &str = "seat-team-1";
const ORGANIZATION_MEMBER_ID: &str = "org-member-team-1";

const ASYNC_USAGE_ENV: &str = "SDKWORK_CLOUDROUTER_ASYNC_USAGE_WORKER_ENABLED";
static ASYNC_USAGE_ENV_LOCK: Mutex<()> = Mutex::new(());

/// Serializes tests that flip the process-global async reconciliation switch
/// and restores the previous value when the test finishes.
struct AsyncUsageEnvGuard {
    previous: Option<String>,
    _lock: std::sync::MutexGuard<'static, ()>,
}

impl AsyncUsageEnvGuard {
    fn enabled() -> Self {
        let lock = ASYNC_USAGE_ENV_LOCK
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let previous = std::env::var(ASYNC_USAGE_ENV).ok();
        std::env::set_var(ASYNC_USAGE_ENV, "true");
        Self {
            previous,
            _lock: lock,
        }
    }
}

impl Drop for AsyncUsageEnvGuard {
    fn drop(&mut self) {
        match self.previous.as_deref() {
            Some(value) => std::env::set_var(ASYNC_USAGE_ENV, value),
            None => std::env::remove_var(ASYNC_USAGE_ENV),
        }
    }
}

fn exchange_settings() -> RechargeSettingsModel {
    RechargeSettingsModel {
        base_currency_code: "CNY".to_owned(),
        base_points_per_cny: "10".to_owned(),
        currency_to_cny_rates: BTreeMap::from([
            ("CNY".to_owned(), "1".to_owned()),
            ("USD".to_owned(), "7".to_owned()),
        ]),
    }
}

fn seat_assignment() -> TeamSeatAdmission {
    TeamSeatAdmission {
        subscription_id: SUBSCRIPTION_ID.to_owned(),
        seat_assignment_id: SEAT_ASSIGNMENT_ID.to_owned(),
        seat_no: 1,
        subscription_status: "active".to_owned(),
        organization_member_id: Some(ORGANIZATION_MEMBER_ID.to_owned()),
    }
}

struct TeamBillingStore {
    usable_points: AtomicI64,
    account_charge_mode: Mutex<ChargeMode>,
    current_seat: Mutex<Result<TeamSeatAdmission, String>>,
    seat_calls: AtomicUsize,
    credit_calls: AtomicUsize,
    policy_calls: AtomicUsize,
    charges: Mutex<Vec<(GatewayBillingContext, GatewayBillingAmount)>>,
    settled: Mutex<Vec<GatewayBillingContext>>,
}

impl TeamBillingStore {
    fn new() -> Self {
        Self {
            usable_points: AtomicI64::new(10_000),
            account_charge_mode: Mutex::new(ChargeMode::PrepaidBalance),
            current_seat: Mutex::new(Ok(seat_assignment())),
            seat_calls: AtomicUsize::new(0),
            credit_calls: AtomicUsize::new(0),
            policy_calls: AtomicUsize::new(0),
            charges: Mutex::new(Vec::new()),
            settled: Mutex::new(Vec::new()),
        }
    }

    fn set_usable_points(&self, points: i64) {
        self.usable_points.store(points, Ordering::SeqCst);
    }

    fn set_account_charge_mode(&self, mode: ChargeMode) {
        *self.account_charge_mode.lock().expect("account charge mode") = mode;
    }

    fn revoke_seat(&self) {
        *self.current_seat.lock().expect("current seat") =
            Err("membership seat assignment was revoked".to_owned());
    }

    fn seat_calls(&self) -> usize {
        self.seat_calls.load(Ordering::SeqCst)
    }

    fn credit_calls(&self) -> usize {
        self.credit_calls.load(Ordering::SeqCst)
    }

    fn policy_calls(&self) -> usize {
        self.policy_calls.load(Ordering::SeqCst)
    }

    fn charges(&self) -> Vec<(GatewayBillingContext, GatewayBillingAmount)> {
        self.charges.lock().expect("charges").clone()
    }

    fn settled(&self) -> Vec<GatewayBillingContext> {
        self.settled.lock().expect("settled").clone()
    }
}

impl GatewayBillingStore for TeamBillingStore {
    fn settlement_mode(&self) -> GatewayBillingSettlementMode {
        GatewayBillingSettlementMode::Synchronous
    }

    fn customer_charge_mode<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, CustomerChargeMode> {
        Box::pin(async { Ok(CustomerChargeMode::Postpaid) })
    }

    fn load_cash_to_points_settings<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, RechargeSettingsModel> {
        Box::pin(async { Ok(exchange_settings()) })
    }

    fn precharge_hold<'a>(
        &'a self,
        _context: GatewayBillingContext,
        _amount: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, String> {
        Box::pin(async { Err(sdkwork_cloudrouter_router_service::domain::DomainError::new("unexpected precharge hold")) })
    }

    fn settle_hold<'a>(
        &'a self,
        _context: GatewayBillingContext,
        _hold_id: String,
        _actual: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async { Err(sdkwork_cloudrouter_router_service::domain::DomainError::new("unexpected settle hold")) })
    }

    fn release_hold<'a>(
        &'a self,
        _context: GatewayBillingContext,
        _hold_id: String,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async { Err(sdkwork_cloudrouter_router_service::domain::DomainError::new("unexpected release hold")) })
    }

    fn precharge<'a>(
        &'a self,
        _context: GatewayBillingContext,
        _amount: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async { Err(sdkwork_cloudrouter_router_service::domain::DomainError::new("unexpected precharge")) })
    }

    fn refund<'a>(
        &'a self,
        _context: GatewayBillingContext,
        _reserved: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async { Err(sdkwork_cloudrouter_router_service::domain::DomainError::new("unexpected refund")) })
    }

    fn charge_postpaid<'a>(
        &'a self,
        context: GatewayBillingContext,
        actual: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        self.charges
            .lock()
            .expect("charges")
            .push((context, actual));
        Box::pin(async { Ok(()) })
    }

    fn billing_policy<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, BillingPolicyParams> {
        self.policy_calls.fetch_add(1, Ordering::SeqCst);
        let charge_mode = *self
            .account_charge_mode
            .lock()
            .expect("account charge mode");
        Box::pin(async move {
            Ok(BillingPolicyParams {
                charge_mode,
                ..BillingPolicyParams::default()
            })
        })
    }

    fn team_service_credit_usable_points<'a>(
        &'a self,
        _query: TeamServiceCreditQuery,
    ) -> GatewayBillingFuture<'a, i64> {
        self.credit_calls.fetch_add(1, Ordering::SeqCst);
        let points = self.usable_points.load(Ordering::SeqCst);
        Box::pin(async move { Ok(points) })
    }

    fn current_team_seat_admission<'a>(
        &'a self,
        _request: TeamSeatAdmissionRequest,
    ) -> GatewayBillingFuture<'a, TeamSeatAdmission> {
        self.seat_calls.fetch_add(1, Ordering::SeqCst);
        let current = self.current_seat.lock().expect("current seat").clone();
        Box::pin(async move {
            current.map_err(sdkwork_cloudrouter_router_service::domain::DomainError::new)
        })
    }

    fn mark_usage_settled<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, ()> {
        self.settled.lock().expect("settled").push(context);
        Box::pin(async { Ok(()) })
    }
}

#[derive(Default)]
struct RecordingRecorder {
    commands: Mutex<Vec<GatewayUsageRecordCommand>>,
}

impl RecordingRecorder {
    fn commands(&self) -> Vec<GatewayUsageRecordCommand> {
        self.commands.lock().expect("commands").clone()
    }
}

impl GatewayUsageRecorder for RecordingRecorder {
    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        self.commands.lock().expect("commands").push(command);
        Box::pin(async { Ok(()) })
    }
}

struct CompletedExecutor;

impl AsyncUsageTaskExecutor for CompletedExecutor {
    fn poll<'a>(&'a self, task: &'a AsyncUsageTask) -> AsyncUsagePollFuture<'a> {
        let billing_request_id = task.billing_request_id();
        Box::pin(async move {
            Ok(AsyncUsagePoll::Completed {
                usage_snapshot: completed_snapshot(),
                billing_request_id,
            })
        })
    }
}

/// Returns one fixed completion snapshot for whichever task it polls.
struct SnapshotExecutor {
    snapshot: Value,
}

impl AsyncUsageTaskExecutor for SnapshotExecutor {
    fn poll<'a>(&'a self, task: &'a AsyncUsageTask) -> AsyncUsagePollFuture<'a> {
        let billing_request_id = task.billing_request_id();
        let snapshot = self.snapshot.clone();
        Box::pin(async move {
            Ok(AsyncUsagePoll::Completed {
                usage_snapshot: snapshot,
                billing_request_id,
            })
        })
    }
}

fn completed_snapshot() -> Value {
    json!({
        "id": "resp_1",
        "object": "response",
        "status": "completed",
        "model": "gpt-4o",
        "usage": {
            "input_tokens": 100,
            "output_tokens": 50,
            "total_tokens": 150
        }
    })
}

fn rate_metadata(rate_hash: &str) -> PricingRateMetadata {
    PricingRateMetadata {
        record_identity: None,
        price_book_code: "models.openai.global.official".to_owned(),
        rate_hash: rate_hash.to_owned(),
        product_code: "models.openai.model".to_owned(),
        operation_code: "model.invoke".to_owned(),
        billability: "chargeable".to_owned(),
        charge_timing: "usage_reported".to_owned(),
        calculation_mode: "per_unit".to_owned(),
        quantity_aggregation: "sum".to_owned(),
        minimum_quantity: DecimalValue::ZERO,
        quantity_step: None,
        priority: 100,
        effective_from: chrono::DateTime::<Utc>::MIN_UTC,
        effective_to: None,
        rate_variant: PricingRateVariant::Standard,
        schedule: None,
        conditions: Vec::new(),
        tiers: Vec::new(),
        formula: None,
    }
}

fn catalog() -> Arc<InMemoryPricingCatalog> {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "openai",
    ));
    catalog.add_model(
        AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]).with_catalog_key(CATALOG_KEY),
    );
    catalog.add_model_upstream_route(ModelUpstreamRoute::new_for_catalog_key(
        CATALOG_KEY,
        "gpt-4o",
        "openai",
        ACCOUNT_ID,
        "gpt-4o",
    ));
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.000000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        ACCOUNT_GROUP_ID,
        TENANT_ID,
        ORGANIZATION_ID,
        "standard-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    ));
    catalog.add_api_key(
        GatewayApiKey::new(
            API_KEY_ID,
            ACCOUNT_GROUP_ID,
            "sk-test",
            "hash:sk-test",
        )
        .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openai", ACCOUNT_ID).with_account_group_binding(
            ACCOUNT_GROUP_ID,
            100,
            100,
        ),
    );
    for (meter, price) in [
        (BillingMeter::LlmInputToken, "10.000000"),
        (BillingMeter::LlmOutputToken, "30.000000"),
    ] {
        let rate_hash = format!("hash-{meter:?}");
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                CATALOG_KEY,
                "gpt-4o",
                PriceSide::OfficialReference,
                meter,
                Money::usd(price).unwrap(),
            )
            .with_rate_metadata(rate_metadata(&rate_hash)),
        );
    }
    Arc::new(catalog)
}

fn team_attribution() -> GatewayUsageAttribution {
    let mut attribution = GatewayUsageAttribution::resolved(
        ORGANIZATION_ID,
        ORGANIZATION_ID,
        1_000,
    );
    attribution.membership_subscription_id = Some(SUBSCRIPTION_ID.to_owned());
    attribution.membership_seat_assignment_id = Some(SEAT_ASSIGNMENT_ID.to_owned());
    attribution.organization_member_id = Some(ORGANIZATION_MEMBER_ID.to_owned());
    attribution.commerce_subscription_id = Some(SUBSCRIPTION_ID.to_owned());
    attribution
}

fn classified_creation_invocation(
    billing_owner: BillingOwnerKind,
    path: &str,
    body: Value,
) -> Invocation {
    let classification = OpenAiResourceClassifier
        .classify(&InvocationClassificationRequest::new(Method::POST, path))
        .expect("classification");
    let (mut resource, _classification_billing, routing) = classification.into_parts();
    resource.requested_model = Some("gpt-4o".to_owned());
    resource.requested_model_catalog_key = Some(CATALOG_KEY.to_owned());
    let billing_organization_id = match billing_owner {
        BillingOwnerKind::Organization => ORGANIZATION_ID,
        BillingOwnerKind::Personal => 0,
    };
    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, path)
            .with_request_id("req-team-async-create")
            .with_body(InvocationBody::json(body)),
        InvocationSubject {
            session_usage_attribution: match billing_owner {
                BillingOwnerKind::Organization => Some(team_attribution()),
                BillingOwnerKind::Personal => None,
            },
            auth_type:
                sdkwork_cloudrouter_router_service::application::InvocationAuthType::GatewayApiKey,
            api_key_id: Some(API_KEY_ID),
            api_key_name_snapshot: Some("team-key".to_owned()),
            tenant_id: TENANT_ID,
            organization_id: ORGANIZATION_ID,
            user_id: USER_ID,
            billing_organization_id,
            billing_owner,
            account_group_id: Some(ACCOUNT_GROUP_ID),
            account_group_code: Some("standard-group".to_owned()),
            pricing_plan_code: Some("standard".to_owned()),
            roles: Vec::new(),
            scopes: Vec::new(),
        },
        resource,
        // This is the server-classified deferred create the async gate sees.
        InvocationBilling::free(),
    );
    invocation.routing = routing;
    invocation.account = Some(InvocationAccount {
        supplier_code: "openai".to_owned(),
        account_id: ACCOUNT_ID,
        region_code: "global".to_owned(),
        credential_id: None,
        credential_rotation: None,
        base_url: Some("https://api.openai.example".to_owned()),
        secret_ref: None,
        auth_profile: ProviderAuthProfile::default(),
        timeout_ms: None,
        retry_policy: None,
        provider_model: None,
        billing_mode:
            sdkwork_cloudrouter_router_service::application::AccountBillingMode::Prepay,
        account_group_id: Some(ACCOUNT_GROUP_ID),
        account_group_code: Some("standard-group".to_owned()),
        pricing_plan_code: Some("standard".to_owned()),
    });
    invocation
}

fn creation_invocation(billing_owner: BillingOwnerKind) -> Invocation {
    classified_creation_invocation(
        billing_owner,
        "/v1/responses",
        json!({"model": "gpt-4o", "background": true, "input": "hi"}),
    )
}

fn billing_store(store: &Arc<TeamBillingStore>) -> Arc<dyn GatewayBillingStore + Send + Sync> {
    store.clone()
}

async fn register_team_task(
    store: &Arc<InMemoryAsyncUsageTaskStore>,
    billing: &Arc<TeamBillingStore>,
    mut invocation: Invocation,
) {
    TeamServiceCreditInterceptor::new(Some(billing_store(billing)))
        .with_async_usage_registration(true)
        .before(&mut invocation)
        .await
        .expect("team admission before dispatch");
    invocation.dispatch = InvocationDispatch::json_response(200, json!({"id": "resp_1"}));
    AsyncUsageRegistrationInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("async usage registration");
}

fn worker(
    store: Arc<InMemoryAsyncUsageTaskStore>,
    billing: Arc<TeamBillingStore>,
    recorder: Option<Arc<RecordingRecorder>>,
) -> AsyncUsageTaskWorker {
    worker_with_executor(
        store,
        billing,
        recorder,
        Arc::new(CompletedExecutor),
    )
}

fn worker_with_executor(
    store: Arc<InMemoryAsyncUsageTaskStore>,
    billing: Arc<TeamBillingStore>,
    recorder: Option<Arc<RecordingRecorder>>,
    executor: Arc<dyn AsyncUsageTaskExecutor>,
) -> AsyncUsageTaskWorker {
    let mut settler = ReplayAsyncUsageSettler::new(catalog(), billing_store(&billing))
        .with_task_store(store.clone());
    if let Some(recorder) = recorder {
        settler = settler.with_recorder(recorder);
    }
    AsyncUsageTaskWorker::new(
        store,
        executor,
        Duration::seconds(30),
        Duration::seconds(5),
        5,
    )
    .with_settler(Arc::new(settler))
}

fn assert_org_membership_attribution(command: &GatewayUsageRecordCommand) {
    assert_eq!(BillingOwnerKind::Organization, command.billing_owner);
    assert_eq!(ORGANIZATION_ID, command.organization_id);
    assert_eq!(ORGANIZATION_ID, command.usage_attribution.billing_organization_id);
    assert_eq!(
        Some(SUBSCRIPTION_ID),
        command.usage_attribution.membership_subscription_id.as_deref()
    );
    assert_eq!(
        Some(SEAT_ASSIGNMENT_ID),
        command.usage_attribution.membership_seat_assignment_id.as_deref()
    );
    assert_eq!(
        Some(ORGANIZATION_MEMBER_ID),
        command.usage_attribution.organization_member_id.as_deref()
    );
}

#[tokio::test]
async fn credit_backed_team_task_debits_the_organization_and_records_membership_attribution() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    register_team_task(&store, &billing, creation_invocation(BillingOwnerKind::Organization))
        .await;

    let recorder = Arc::new(RecordingRecorder::default());
    let worker = worker(store.clone(), billing.clone(), Some(recorder.clone()));
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));

    let charges = billing.charges();
    assert_eq!(1, charges.len(), "exactly one organization charge");
    let (context, amount) = &charges[0];
    assert_eq!(BillingOwnerKind::Organization, context.billing_owner);
    assert_eq!(ORGANIZATION_ID, context.organization_id);
    assert_eq!(TENANT_ID, context.tenant_id);
    assert_eq!(USER_ID, context.user_id);
    assert_eq!(Some(API_KEY_ID), context.api_key_id);
    assert_eq!("async:background_response:resp_1", context.request_id);
    assert_eq!("175000", amount.amount);
    assert_eq!("USD", amount.currency);
    assert_eq!(
        vec!["async:background_response:resp_1".to_owned()],
        billing
            .settled()
            .into_iter()
            .map(|context| context.request_id)
            .collect::<Vec<_>>()
    );

    let commands = recorder.commands();
    assert!(!commands.is_empty(), "usage facts are persisted");
    for command in &commands {
        assert_org_membership_attribution(command);
    }
    assert!(
        commands
            .iter()
            .filter_map(|command| command.debit_points)
            .sum::<i64>()
            > 0
    );

    assert_eq!(
        0,
        worker
            .run_once(now + Duration::seconds(120), 10)
            .await
            .expect("second pass")
    );
    assert_eq!(1, billing.charges().len(), "settled task cannot debit twice");
}

#[tokio::test]
async fn zero_credit_team_deferred_create_is_denied_before_dispatch_and_registration() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    billing.set_usable_points(0);
    let mut invocation = creation_invocation(BillingOwnerKind::Organization);

    let error = TeamServiceCreditInterceptor::new(Some(billing_store(&billing)))
        .with_async_usage_registration(true)
        .before(&mut invocation)
        .await
        .expect_err("zero-Credit organization job must fail before provider dispatch");
    assert_eq!(InvocationErrorKind::TeamCreditsRequired, error.kind);
    assert!(invocation.dispatch.response.is_none(), "nothing was dispatched");
    assert!(billing.charges().is_empty());
    assert!(
        store
            .claim_due(
                Utc::now() + Duration::seconds(1),
                10,
                Duration::seconds(30),
            )
            .await
            .expect("claim")
            .is_empty(),
        "the denied request created no async task"
    );
}

#[tokio::test]
async fn team_seat_revoked_before_completion_fails_closed_without_debit() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    register_team_task(&store, &billing, creation_invocation(BillingOwnerKind::Organization))
        .await;
    billing.revoke_seat();

    let worker = worker(store.clone(), billing.clone(), None);
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));
    assert!(billing.charges().is_empty(), "revoked seat must not debit");
    assert!(billing.settled().is_empty(), "no usage fact is marked settled");
    assert_eq!(1, billing.seat_calls(), "membership seat was re-read");

    let retryable = store
        .claim_due(now + Duration::seconds(10), 10, Duration::seconds(30))
        .await
        .expect("claim");
    assert_eq!(1, retryable.len(), "failed settlement is rescheduled, not settled");
}

#[tokio::test]
async fn zero_credits_after_creation_fails_closed_without_debit() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    register_team_task(&store, &billing, creation_invocation(BillingOwnerKind::Organization))
        .await;
    billing.set_usable_points(0);

    let worker = worker(store.clone(), billing.clone(), None);
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));
    assert!(billing.charges().is_empty(), "zero Credits must not debit");
    assert!(billing.settled().is_empty());
    assert_eq!(
        2,
        billing.policy_calls(),
        "the create gate and the completion gate each read the policy"
    );
    assert_eq!(
        2,
        billing.credit_calls(),
        "Credits were checked at create and re-read at completion"
    );
    let retryable = store
        .claim_due(now + Duration::seconds(10), 10, Duration::seconds(30))
        .await
        .expect("claim");
    assert_eq!(1, retryable.len(), "failed settlement is rescheduled, not settled");
}

#[tokio::test]
async fn server_byok_team_task_settles_without_debit_after_revalidation() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    billing.set_account_charge_mode(ChargeMode::Byok);
    billing.set_usable_points(0);
    register_team_task(&store, &billing, creation_invocation(BillingOwnerKind::Organization))
        .await;

    let recorder = Arc::new(RecordingRecorder::default());
    let worker = worker(store.clone(), billing.clone(), Some(recorder.clone()));
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));

    assert!(billing.charges().is_empty(), "BYOK completion waives the debit");
    assert_eq!(1, billing.settled().len(), "waived usage is marked settled");
    assert_eq!(1, billing.seat_calls(), "BYOK still requires a live seat");
    assert!(
        billing
            .settled()
            .iter()
            .all(|context| context.billing_owner == BillingOwnerKind::Organization)
    );
    let commands = recorder.commands();
    assert!(!commands.is_empty());
    for command in &commands {
        assert_org_membership_attribution(command);
        assert_eq!(Some(0), command.debit_points);
    }

    assert!(
        store
            .claim_due(
                now + Duration::seconds(120),
                10,
                Duration::seconds(30),
            )
            .await
            .expect("claim")
            .is_empty(),
        "waived task is terminal"
    );
}

#[tokio::test]
async fn persisted_byok_completion_waiver_survives_a_policy_change_on_retry() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    billing.set_account_charge_mode(ChargeMode::Byok);
    billing.set_usable_points(0);
    register_team_task(&store, &billing, creation_invocation(BillingOwnerKind::Organization))
        .await;

    let claim_at = Utc::now() + Duration::seconds(1);
    let claimed = store
        .claim_due(claim_at, 10, Duration::seconds(30))
        .await
        .expect("claim");
    assert_eq!(1, claimed.len());
    let recorder = Arc::new(RecordingRecorder::default());
    let settler = ReplayAsyncUsageSettler::new(catalog(), billing_store(&billing))
        .with_recorder(recorder.clone())
        .with_task_store(store.clone());
    settler
        .settle(&claimed[0], &completed_snapshot())
        .await
        .expect("first BYOK completion");
    assert!(billing.charges().is_empty());

    // Simulate a crash before the worker marked the task settled: the account
    // policy changes to ordinary paid traffic with no usable Credits before the
    // retry claims the row. The persisted BYOK waiver must still be honored
    // without topping up the Credits balance.
    billing.set_account_charge_mode(ChargeMode::PrepaidBalance);
    assert_eq!(0, billing.usable_points.load(Ordering::SeqCst));
    let policy_calls_before_retry = billing.policy_calls();
    let retry_at = claim_at + Duration::seconds(60);
    let retried = store
        .claim_due(retry_at, 10, Duration::seconds(30))
        .await
        .expect("retry claim");
    assert_eq!(1, retried.len());
    let decision = &retried[0].metadata.as_ref().expect("metadata")["completionBillingDecision"];
    assert_eq!(Some(true), decision["waived"].as_bool());
    settler
        .settle(&retried[0], &completed_snapshot())
        .await
        .expect("retry completion must honor the persisted BYOK waiver without topping up Credits");
    assert!(
        billing.charges().is_empty(),
        "the persisted BYOK waiver must not flip into a charge on retry"
    );
    assert_eq!(
        policy_calls_before_retry,
        billing.policy_calls(),
        "a persisted waiver skips a fresh Credits/BYOK policy read"
    );
    assert_eq!(
        0,
        billing.credit_calls(),
        "a persisted waiver never re-checks usable Credits"
    );
    assert_eq!(
        2,
        billing.seat_calls(),
        "the membership seat is still revalidated on the retry"
    );
    assert!(
        recorder
            .commands()
            .iter()
            .all(|command| command.debit_points == Some(0))
    );
}

#[tokio::test]
#[allow(clippy::await_holding_lock)]
async fn real_billing_policy_defers_background_response_and_thread_run_creation_until_completion() {
    let _env = AsyncUsageEnvGuard::enabled();
    let cases = [
        (
            "/v1/responses",
            json!({"model": "gpt-4o", "background": true, "input": "hi"}),
            json!({"id": "resp_1"}),
            completed_snapshot(),
            "async:background_response:resp_1",
        ),
        (
            "/v1/threads/thread_9/runs",
            json!({"assistant_id": "asst_1", "model": "gpt-4o"}),
            json!({"id": "run_1", "thread_id": "thread_9", "status": "queued"}),
            json!({
                "id": "run_1",
                "object": "thread.run",
                "status": "completed",
                "usage": {
                    "prompt_tokens": 100,
                    "completion_tokens": 50,
                    "total_tokens": 150
                }
            }),
            "async:thread_run:run_1",
        ),
    ];

    for (path, body, create_response, snapshot, billing_request_id) in cases {
        let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
        let billing = Arc::new(TeamBillingStore::new());

        // The real server policy must classify the create before dispatch:
        // deferred Free only because the completion worker can charge it.
        let mut invocation =
            classified_creation_invocation(BillingOwnerKind::Organization, path, body);
        BillingPolicyInterceptor
            .before(&mut invocation)
            .await
            .expect("billing policy");
        assert_eq!(BillingMode::Free, invocation.billing.mode, "{path}");
        assert!(!invocation.billing.pricing_required, "{path}");
        assert!(!invocation.billing.settlement_required, "{path}");

        TeamServiceCreditInterceptor::new(Some(billing_store(&billing)))
            .with_async_usage_registration(true)
            .before(&mut invocation)
            .await
            .unwrap_or_else(|error| panic!("{path} team gate: {error:?}"));
        invocation.dispatch = InvocationDispatch::json_response(200, create_response);
        AsyncUsageRegistrationInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .unwrap_or_else(|error| panic!("{path} registration: {error:?}"));

        let worker = worker_with_executor(
            store.clone(),
            billing.clone(),
            None,
            Arc::new(SnapshotExecutor { snapshot }),
        );
        let now = Utc::now() + Duration::seconds(1);
        assert_eq!(
            1,
            worker.run_once(now, 10).await.expect("worker pass"),
            "{path}"
        );

        let charges = billing.charges();
        assert_eq!(
            1,
            charges.len(),
            "{path} must charge exactly once at completion"
        );
        assert_eq!("175000", charges[0].1.amount, "{path}");
        assert_eq!(billing_request_id, charges[0].0.request_id, "{path}");
        assert_eq!(
            BillingOwnerKind::Organization,
            charges[0].0.billing_owner,
            "{path}"
        );
        assert_eq!(ORGANIZATION_ID, charges[0].0.organization_id, "{path}");
        assert_eq!(
            vec![billing_request_id.to_owned()],
            billing
                .settled()
                .into_iter()
                .map(|context| context.request_id)
                .collect::<Vec<_>>(),
            "{path}"
        );
        assert!(
            store
                .claim_due(
                    now + Duration::seconds(120),
                    10,
                    Duration::seconds(30),
                )
                .await
                .expect("claim")
                .is_empty(),
            "{path} settled task is terminal"
        );
    }
}

#[tokio::test]
async fn personal_async_task_keeps_personal_billing_and_never_reads_team_gates() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let billing = Arc::new(TeamBillingStore::new());
    register_team_task(&store, &billing, creation_invocation(BillingOwnerKind::Personal)).await;

    let worker = worker(store.clone(), billing.clone(), None);
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));

    let charges = billing.charges();
    assert_eq!(1, charges.len(), "personal task still charges its user wallet");
    let (context, amount) = &charges[0];
    assert_eq!(BillingOwnerKind::Personal, context.billing_owner);
    assert_eq!(ORGANIZATION_ID, context.organization_id);
    assert_eq!("175000", amount.amount);
    assert_eq!(0, billing.seat_calls());
    assert_eq!(0, billing.credit_calls());
    assert_eq!(0, billing.policy_calls());
}

fn tampered_task(upstream_id: &str) -> sdkwork_cloudrouter_router_service::domain::NewAsyncUsageTask {
    sdkwork_cloudrouter_router_service::domain::NewAsyncUsageTask {
        tenant_id: TENANT_ID,
        organization_id: ORGANIZATION_ID,
        user_id: Some(USER_ID),
        api_key_id: API_KEY_ID,
        request_id: "req-tampered-metadata".to_owned(),
        task_kind: AsyncUsageTaskKind::BackgroundResponse,
        upstream_id: upstream_id.to_owned(),
        catalog_key: Some(CATALOG_KEY.to_owned()),
        supplier_code: "openai".to_owned(),
        account_id: ACCOUNT_ID,
        region_code: "global".to_owned(),
        metadata: Some(json!({
            "method": "POST",
            "path": "/v1/responses",
            "model": "gpt-4o",
            "accountGroupId": ACCOUNT_GROUP_ID,
            "pricingPlanCode": "standard",
            "billingOwner": "organization",
            "billingOrganizationId": ORGANIZATION_ID,
            "billingMode": "free",
            "billingAdmission": "byok",
            "byok": true,
            "waived": true,
            "chargingWaived": true,
            "billingContextVersion": 1,
            "billingContextCapturedAtEpochMillis": 1_000,
            "membershipSubscriptionId": SUBSCRIPTION_ID,
            "membershipSeatAssignmentId": SEAT_ASSIGNMENT_ID
        })),
    }
}

#[tokio::test]
async fn spoofed_metadata_classification_cannot_waive_or_bypass_completion_gates() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    store
        .enqueue(tampered_task("resp_1"))
        .await
        .expect("enqueue tampered task");
    let billing = Arc::new(TeamBillingStore::new());
    billing.set_usable_points(0);
    billing.set_account_charge_mode(ChargeMode::PrepaidBalance);

    let worker = worker(store.clone(), billing.clone(), None);
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));
    assert!(
        billing.charges().is_empty(),
        "metadata BYOK/waiver fields are not authorization"
    );
    assert!(billing.settled().is_empty());
    assert_eq!(1, billing.seat_calls());
    assert_eq!(1, billing.policy_calls());
    assert_eq!(1, billing.credit_calls());
    assert_eq!(
        1,
        store
            .claim_due(now + Duration::seconds(10), 10, Duration::seconds(30))
            .await
            .expect("claim")
            .len()
    );
}

#[tokio::test]
async fn organization_scoped_task_without_persisted_context_fails_closed() {
    let store = Arc::new(InMemoryAsyncUsageTaskStore::new());
    let mut task = tampered_task("resp_legacy");
    task.metadata = Some(json!({
        "method": "POST",
        "path": "/v1/responses",
        "model": "gpt-4o",
        "accountGroupId": ACCOUNT_GROUP_ID,
        "pricingPlanCode": "standard"
    }));
    store.enqueue(task).await.expect("enqueue legacy task");
    let billing = Arc::new(TeamBillingStore::new());

    let worker = worker(store.clone(), billing.clone(), None);
    let now = Utc::now() + Duration::seconds(1);
    assert_eq!(1, worker.run_once(now, 10).await.expect("worker pass"));
    assert!(
        billing.charges().is_empty(),
        "an org-scoped task without persisted context must not fall back to personal billing"
    );
    assert!(billing.settled().is_empty());
    assert_eq!(0, billing.seat_calls());
    assert_eq!(0, billing.credit_calls());
    assert_eq!(
        1,
        store
            .claim_due(now + Duration::seconds(10), 10, Duration::seconds(30))
            .await
            .expect("claim")
            .len()
    );
}
