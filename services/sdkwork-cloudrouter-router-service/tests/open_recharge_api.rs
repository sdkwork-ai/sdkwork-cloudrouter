//! HTTP contract and security regression for the API-key relay recharge surface.
//!
//! This surface handles money: it authenticates a relay API key, prices a grant
//! server-side, and exposes the key owner's Token Bank wallet. The tests pin the
//! properties a regression would silently break:
//!
//! - no API key (or an unknown one) never reaches the store;
//! - the order/balance subject always comes from the key, never from request
//!   headers or body fields (no cross-owner/tenant recharge);
//! - the body cannot smuggle identity or a client-chosen grant;
//! - malformed input and store failures map to `application/problem+json`
//!   without leaking secrets;
//! - the balance endpoint reads the same Token Bank wallet the orders credit.

use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use sdkwork_cloudrouter_router_service::api::{
    open_recharge_router, CouponRedeemedBenefit, CouponRedemptionResult, GatewayBalanceStore,
    GatewayTokenBankBalance, OpenCouponRedeemCommand, OpenRechargeCatalog, OpenRechargeFuture,
    OpenRechargeOrderCommand, OpenRechargeStore, OpenRechargeStoreError, OpenRechargeSubject,
    OpenSubscriptionOrderCommand, RechargeOption, RechargeOrder, SubscriptionOrder,
    SubscriptionPlanItem, SubscriptionPlanList,
};
use sdkwork_cloudrouter_router_service::application::ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::domain::{
    DecimalValue, GatewayApiKey, Money, PriceSide, PricingPlan, UpstreamAccountGroup,
};
use sdkwork_cloudrouter_router_service::infrastructure::crypto::HmacSha256ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use tower::ServiceExt;

const RELAY_SECRET: &str = "sk-relay-secret";
const TENANT_ID: i64 = 10_001;
const ORGANIZATION_ID: i64 = 20_002;
const OWNER_USER_ID: i64 = 30_003;

/// Recharge store that records what the router asked it to do.
#[derive(Default)]
struct MockStore {
    state: Mutex<MockStoreState>,
}

#[derive(Default)]
struct MockStoreState {
    create_calls: usize,
    catalog_calls: usize,
    retrieve_calls: usize,
    last_subject: Option<OpenRechargeSubject>,
    last_command: Option<OpenRechargeOrderCommand>,
    last_order_lookup: Option<String>,
    create_error: Option<OpenRechargeStoreError>,
    order: Option<RechargeOrder>,
    coupon_calls: usize,
    last_coupon_command: Option<OpenCouponRedeemCommand>,
    subscription_plan_calls: usize,
    subscription_create_calls: usize,
    subscription_retrieve_calls: usize,
    last_subscription_command: Option<OpenSubscriptionOrderCommand>,
    last_subscription_order_lookup: Option<String>,
    subscription_order: Option<SubscriptionOrder>,
}

impl MockStore {
    fn with_create_error(error: OpenRechargeStoreError) -> Arc<Self> {
        let store = Arc::new(Self::default());
        store.state.lock().expect("store lock").create_error = Some(error);
        store
    }

    fn with_missing_order() -> Arc<Self> {
        Arc::new(Self::default())
    }

    fn create_calls(&self) -> usize {
        self.state.lock().expect("store lock").create_calls
    }

    fn catalog_calls(&self) -> usize {
        self.state.lock().expect("store lock").catalog_calls
    }

    fn retrieve_calls(&self) -> usize {
        self.state.lock().expect("store lock").retrieve_calls
    }

    fn last_subject(&self) -> Option<OpenRechargeSubject> {
        self.state.lock().expect("store lock").last_subject.clone()
    }

    fn last_command(&self) -> Option<OpenRechargeOrderCommand> {
        self.state.lock().expect("store lock").last_command.clone()
    }

    fn last_order_lookup(&self) -> Option<String> {
        self.state
            .lock()
            .expect("store lock")
            .last_order_lookup
            .clone()
    }
}

impl OpenRechargeStore for MockStore {
    fn list_catalog<'a>(
        &'a self,
        subject: &'a OpenRechargeSubject,
    ) -> OpenRechargeFuture<'a, OpenRechargeCatalog> {
        Box::pin(async move {
            {
                let mut state = self.state.lock().expect("store lock");
                state.catalog_calls += 1;
                state.last_subject = Some(subject.clone());
            }
            Ok(sample_catalog())
        })
    }

    fn create_order<'a>(
        &'a self,
        command: OpenRechargeOrderCommand,
    ) -> OpenRechargeFuture<'a, RechargeOrder> {
        Box::pin(async move {
            let create_error = {
                let mut state = self.state.lock().expect("store lock");
                state.create_calls += 1;
                state.last_subject = Some(command.subject.clone());
                state.last_command = Some(command);
                state.create_error.clone()
            };
            match create_error {
                Some(error) => Err(error),
                None => Ok(sample_order()),
            }
        })
    }

    fn retrieve_order<'a>(
        &'a self,
        subject: &'a OpenRechargeSubject,
        order_id: &'a str,
    ) -> OpenRechargeFuture<'a, Option<RechargeOrder>> {
        Box::pin(async move {
            let order = {
                let mut state = self.state.lock().expect("store lock");
                state.retrieve_calls += 1;
                state.last_subject = Some(subject.clone());
                state.last_order_lookup = Some(order_id.to_owned());
                state.order.clone()
            };
            Ok(order)
        })
    }

    fn redeem_coupon<'a>(
        &'a self,
        command: OpenCouponRedeemCommand,
    ) -> OpenRechargeFuture<'a, CouponRedemptionResult> {
        Box::pin(async move {
            let mut state = self.state.lock().expect("store lock");
            state.coupon_calls += 1;
            state.last_subject = Some(command.subject.clone());
            state.last_coupon_command = Some(command);
            Ok(sample_coupon_redemption())
        })
    }

    fn list_subscription_plans<'a>(
        &'a self,
        subject: &'a OpenRechargeSubject,
    ) -> OpenRechargeFuture<'a, SubscriptionPlanList> {
        Box::pin(async move {
            let mut state = self.state.lock().expect("store lock");
            state.subscription_plan_calls += 1;
            state.last_subject = Some(subject.clone());
            Ok(sample_subscription_plans())
        })
    }

    fn create_subscription_order<'a>(
        &'a self,
        command: OpenSubscriptionOrderCommand,
    ) -> OpenRechargeFuture<'a, SubscriptionOrder> {
        Box::pin(async move {
            let mut state = self.state.lock().expect("store lock");
            state.subscription_create_calls += 1;
            state.last_subject = Some(command.subject.clone());
            state.last_subscription_command = Some(command);
            Ok(sample_subscription_order())
        })
    }

    fn retrieve_subscription_order<'a>(
        &'a self,
        subject: &'a OpenRechargeSubject,
        order_id: &'a str,
    ) -> OpenRechargeFuture<'a, Option<SubscriptionOrder>> {
        Box::pin(async move {
            let order = {
                let mut state = self.state.lock().expect("store lock");
                state.subscription_retrieve_calls += 1;
                state.last_subject = Some(subject.clone());
                state.last_subscription_order_lookup = Some(order_id.to_owned());
                state.subscription_order.clone()
            };
            Ok(order)
        })
    }
}

/// Balance store that records the wallet lookup it received.
#[derive(Default)]
struct MockBalanceStore {
    state: Mutex<MockBalanceState>,
}

#[derive(Default)]
struct MockBalanceState {
    calls: usize,
    last_lookup: Option<(i64, i64, i64)>,
    fail_with: Option<String>,
}

impl MockBalanceStore {
    fn failing(message: &str) -> Arc<Self> {
        let store = Arc::new(Self::default());
        store.state.lock().expect("balance lock").fail_with = Some(message.to_owned());
        store
    }

    fn calls(&self) -> usize {
        self.state.lock().expect("balance lock").calls
    }

    fn last_lookup(&self) -> Option<(i64, i64, i64)> {
        self.state.lock().expect("balance lock").last_lookup
    }
}

#[async_trait::async_trait]
impl GatewayBalanceStore for MockBalanceStore {
    async fn retrieve_token_bank_balance(
        &self,
        tenant_id: i64,
        organization_id: i64,
        user_id: i64,
    ) -> Result<GatewayTokenBankBalance, String> {
        let mut state = self.state.lock().expect("balance lock");
        state.calls += 1;
        state.last_lookup = Some((tenant_id, organization_id, user_id));
        if let Some(message) = state.fail_with.clone() {
            return Err(message);
        }
        Ok(GatewayTokenBankBalance {
            available: "250000000".to_owned(),
            frozen: "0".to_owned(),
            unit: "TOKEN_BANK".to_owned(),
        })
    }
}

fn sample_catalog() -> OpenRechargeCatalog {
    OpenRechargeCatalog {
        items: vec![RechargeOption {
            package_id: "pkg-100".to_owned(),
            label: "100".to_owned(),
            points: 100_000_000,
            bonus_points: 0,
            grant_amount: 100_000_000,
            price_amount: "10.00".to_owned(),
            currency_code: "CNY".to_owned(),
            recommended: true,
        }],
        currency_code: "CNY".to_owned(),
        points_unit: "TOKEN_BANK".to_owned(),
        custom_amount_supported: true,
        min_amount: Some("0.01".to_owned()),
        max_amount: Some("10000.00".to_owned()),
        agreement: String::new(),
    }
}

fn sample_order() -> RechargeOrder {
    RechargeOrder {
        order_id: "RC0001".to_owned(),
        order_no: "RC0001".to_owned(),
        out_trade_no: "RECHARGE0001".to_owned(),
        amount: "10.00".to_owned(),
        currency_code: "CNY".to_owned(),
        points: 100_000_000,
        status: "pending".to_owned(),
        next_action: "cashier".to_owned(),
        cashier_url: "https://cashier.example/pay/RC0001".to_owned(),
        qr_code_payload: "https://cashier.example/pay/RC0001".to_owned(),
        expires_at: "2026-11-29T11:00:00Z".to_owned(),
        paid_at: None,
        created_at: "2026-11-29T10:30:00Z".to_owned(),
    }
}

fn sample_coupon_redemption() -> CouponRedemptionResult {
    CouponRedemptionResult {
        order_id: "order-coupon-1".to_owned(),
        order_no: "CP0001".to_owned(),
        status: "fulfilled".to_owned(),
        replayed: false,
        benefit: CouponRedeemedBenefit {
            kind: "points_credit".to_owned(),
            grant_points: Some("500".to_owned()),
            ..CouponRedeemedBenefit::default()
        },
    }
}

fn sample_subscription_plans() -> SubscriptionPlanList {
    SubscriptionPlanList {
        items: vec![SubscriptionPlanItem {
            package_id: "101".to_owned(),
            package_group_id: "10".to_owned(),
            plan_id: "plan-1".to_owned(),
            name: "Pro Monthly".to_owned(),
            description: None,
            plan_name: Some("Pro".to_owned()),
            plan_rank: "1".to_owned(),
            price_amount: "29.00".to_owned(),
            original_price_amount: None,
            currency_code: "CNY".to_owned(),
            duration_days: "30".to_owned(),
            points: "1000".to_owned(),
            gift_quota_points: "0".to_owned(),
            recurrence_cycle: Some("month".to_owned()),
            recommended: true,
            tags: vec!["pro".to_owned()],
        }],
    }
}

fn sample_subscription_order() -> SubscriptionOrder {
    SubscriptionOrder {
        order_id: "MB0001".to_owned(),
        order_no: "MB0001".to_owned(),
        out_trade_no: "MEMBERSHIP0001".to_owned(),
        action: "purchase".to_owned(),
        package_id: "101".to_owned(),
        package_name: "Pro Monthly".to_owned(),
        amount: "29.00".to_owned(),
        currency_code: "CNY".to_owned(),
        duration_days: "30".to_owned(),
        quantity: "1".to_owned(),
        status: "pending".to_owned(),
        next_action: "cashier".to_owned(),
        cashier_url: "https://cashier.example/pay/MB0001".to_owned(),
        qr_code_payload: "https://cashier.example/pay/MB0001".to_owned(),
        expires_at: "2026-11-29T11:00:00Z".to_owned(),
        paid_at: None,
        created_at: "2026-11-29T10:30:00Z".to_owned(),
    }
}

/// Router bundle of one test: the relay router plus the stores it recorded into.
struct RelayHarness {
    router: axum::Router,
    store: Arc<MockStore>,
    balance: Arc<MockBalanceStore>,
}

fn relay_harness(store: Arc<MockStore>) -> RelayHarness {
    relay_harness_with_balance(store, Arc::new(MockBalanceStore::default()))
}

fn relay_harness_with_balance(
    store: Arc<MockStore>,
    balance: Arc<MockBalanceStore>,
) -> RelayHarness {
    let hasher = Arc::new(
        HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").expect("hasher"),
    );
    let key_hash = hasher.hash_secret(RELAY_SECRET).expect("hash");
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        10,
        TENANT_ID,
        ORGANIZATION_ID,
        "standard-group",
        "standard",
        DecimalValue::parse("1.100000").expect("reference price"),
    ));
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.000000").expect("plan"),
        Money::usd("0.000000").expect("money"),
    ));
    catalog.add_api_key(
        GatewayApiKey::new(101, 10, "sk-relay", &key_hash).with_owner(
            TENANT_ID,
            ORGANIZATION_ID,
            OWNER_USER_ID,
        ),
    );
    let router = open_recharge_router(Arc::new(catalog), hasher, store.clone(), balance.clone());
    RelayHarness {
        router,
        store,
        balance,
    }
}

fn authorized(method: &str, uri: &str) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(uri)
        .header("authorization", format!("Bearer {RELAY_SECRET}"))
        .body(Body::empty())
        .expect("request")
}

fn authorized_json(method: &str, uri: &str, body: &str) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(uri)
        .header("authorization", format!("Bearer {RELAY_SECRET}"))
        .header("content-type", "application/json")
        .body(Body::from(body.to_owned()))
        .expect("request")
}

async fn json_body(response: axum::response::Response) -> serde_json::Value {
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("body");
    serde_json::from_slice(&bytes).expect("json body")
}

fn assert_problem_json(response: &axum::response::Response, status: StatusCode) {
    assert_eq!(status, response.status());
    assert_eq!(
        "application/problem+json",
        response
            .headers()
            .get("content-type")
            .and_then(|value| value.to_str().ok())
            .unwrap_or_default()
    );
}

#[tokio::test]
async fn relay_recharge_rejects_missing_and_unknown_api_keys_before_any_store_call() {
    let harness = relay_harness(Arc::new(MockStore::default()));

    for request in [
        Request::builder()
            .method("GET")
            .uri("/v1/recharge/balance")
            .body(Body::empty())
            .expect("request"),
        Request::builder()
            .method("GET")
            .uri("/v1/recharge/balance")
            .header("authorization", "Bearer sk-not-a-key")
            .body(Body::empty())
            .expect("request"),
        Request::builder()
            .method("POST")
            .uri("/v1/recharge/orders")
            .header("content-type", "application/json")
            .body(Body::from(r#"{"packageId":"pkg-100"}"#))
            .expect("request"),
    ] {
        let response = harness
            .router
            .clone()
            .oneshot(request)
            .await
            .expect("response");
        assert_problem_json(&response, StatusCode::UNAUTHORIZED);
        let payload = json_body(response).await;
        assert_eq!(401, payload["status"]);
        assert!(
            payload["code"].is_i64(),
            "problem detail must carry a numeric platform code"
        );
        assert!(
            !payload.to_string().contains(RELAY_SECRET),
            "an authentication failure must never echo the presented credential"
        );
    }

    assert_eq!(
        0,
        harness.balance.calls(),
        "balance store must not be reached"
    );
    assert_eq!(
        0,
        harness.store.create_calls(),
        "order store must not be reached"
    );
}

#[tokio::test]
async fn relay_balance_reads_the_token_bank_wallet_of_the_key_owner_only() {
    let harness = relay_harness(Arc::new(MockStore::default()));

    // Identity projection headers are client-controlled; they must be ignored.
    let response = harness
        .router
        .clone()
        .oneshot(
            authorized("GET", "/v1/recharge/balance")
                .with_spoofed_identity_headers(999_999, 888_888),
        )
        .await
        .expect("response");

    assert_eq!(StatusCode::OK, response.status());
    let payload = json_body(response).await;
    assert_eq!(0, payload["code"]);
    assert_eq!("250000000", payload["data"]["amount"]);
    assert_eq!("TOKEN_BANK", payload["data"]["unit"]);
    assert_eq!(
        Some((TENANT_ID, ORGANIZATION_ID, OWNER_USER_ID)),
        harness.balance.last_lookup(),
        "the wallet lookup must use the API key owner, never request headers"
    );
}

#[tokio::test]
async fn relay_order_creation_is_bound_to_the_api_key_owner_and_body_fields() {
    let harness = relay_harness(Arc::new(MockStore::default()));

    let response = harness
        .router
        .clone()
        .oneshot(
            authorized_json("POST", "/v1/recharge/orders", r#"{"packageId":"pkg-100"}"#)
                .with_spoofed_identity_headers(999_999, 888_888),
        )
        .await
        .expect("response");

    assert_eq!(StatusCode::CREATED, response.status());
    let payload = json_body(response).await;
    assert_eq!("RC0001", payload["data"]["orderId"]);
    assert_eq!(100_000_000, payload["data"]["points"]);

    let command = harness.store.last_command().expect("order command");
    assert_eq!(TENANT_ID.to_string(), command.subject.tenant_id);
    assert_eq!(
        Some(ORGANIZATION_ID.to_string()),
        command.subject.organization_id
    );
    assert_eq!(OWNER_USER_ID.to_string(), command.subject.user_id);
    assert_eq!(Some("pkg-100"), command.package_id.as_deref());
}

#[tokio::test]
async fn relay_order_body_cannot_smuggle_identity_or_a_client_chosen_grant() {
    for body in [
        r#"{"packageId":"pkg-100","tenantId":"999"}"#,
        r#"{"packageId":"pkg-100","ownerUserId":"999"}"#,
        r#"{"packageId":"pkg-100","grantAmount":"999999999"}"#,
        r#"{"packageId":"pkg-100","targetAsset":"points"}"#,
        r#"{"packageId":"pkg-100","subject":"points_recharge"}"#,
    ] {
        let harness = relay_harness(Arc::new(MockStore::default()));
        let response = harness
            .router
            .clone()
            .oneshot(authorized_json("POST", "/v1/recharge/orders", body))
            .await
            .expect("response");
        assert_problem_json(&response, StatusCode::BAD_REQUEST);
        assert_eq!(
            0,
            harness.store.create_calls(),
            "a rejected body must never create an order: {body}"
        );
    }
}

#[tokio::test]
async fn relay_order_creation_validates_the_package_or_amount_contract() {
    // The wire contract owns mutual exclusion and positivity. Amount *scale*
    // (more than two fraction digits) is rejected by the commerce store, so it is
    // covered by the store unit tests instead of this router-level mock.
    for (body, expected) in [
        (r#"{}"#, StatusCode::UNPROCESSABLE_ENTITY),
        (
            r#"{"packageId":"pkg-100","amount":"10.00"}"#,
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (r#"{"amount":"-1"}"#, StatusCode::UNPROCESSABLE_ENTITY),
        (r#"{"amount":"0"}"#, StatusCode::UNPROCESSABLE_ENTITY),
    ] {
        let harness = relay_harness(Arc::new(MockStore::default()));
        let response = harness
            .router
            .clone()
            .oneshot(authorized_json("POST", "/v1/recharge/orders", body))
            .await
            .expect("response");
        assert_problem_json(&response, expected);
        assert_eq!(0, harness.store.create_calls());
    }
}

#[tokio::test]
async fn relay_order_lookup_is_scoped_and_rejects_oversized_ids() {
    let found = Arc::new(MockStore::default());
    {
        let mut state = found.state.lock().expect("store lock");
        state.order = Some(sample_order());
    }
    let harness = relay_harness(found);

    let response = harness
        .router
        .clone()
        .oneshot(authorized("GET", "/v1/recharge/orders/ORDER-1"))
        .await
        .expect("response");
    assert_eq!(StatusCode::OK, response.status());
    assert_eq!(
        Some("ORDER-1"),
        harness.store.last_order_lookup().as_deref(),
        "the store must receive the requested order id"
    );
    let subject = harness.store.last_subject().expect("subject");
    assert_eq!(OWNER_USER_ID.to_string(), subject.user_id);

    // A foreign or unknown order is a not-found, never a cross-owner leak.
    let missing = relay_harness(MockStore::with_missing_order());
    let response = missing
        .router
        .clone()
        .oneshot(authorized("GET", "/v1/recharge/orders/ORDER-404"))
        .await
        .expect("response");
    assert_problem_json(&response, StatusCode::NOT_FOUND);

    let oversized = "O".repeat(129);
    let response = harness
        .router
        .clone()
        .oneshot(authorized(
            "GET",
            &format!("/v1/recharge/orders/{oversized}"),
        ))
        .await
        .expect("response");
    assert_problem_json(&response, StatusCode::BAD_REQUEST);
    assert_eq!(
        1,
        harness.store.retrieve_calls(),
        "an oversized id must be rejected before the store lookup"
    );
}

#[tokio::test]
async fn relay_store_errors_map_to_problem_details() {
    for (error, expected) in [
        (
            OpenRechargeStoreError::NotFound("recharge package pkg-100 was not found".to_owned()),
            StatusCode::NOT_FOUND,
        ),
        (
            OpenRechargeStoreError::Conflict("duplicate idempotency key".to_owned()),
            StatusCode::CONFLICT,
        ),
        (
            OpenRechargeStoreError::Unavailable("commerce pool unavailable".to_owned()),
            StatusCode::SERVICE_UNAVAILABLE,
        ),
    ] {
        let harness = relay_harness(MockStore::with_create_error(error));
        let response = harness
            .router
            .clone()
            .oneshot(authorized_json(
                "POST",
                "/v1/recharge/orders",
                r#"{"amount":"10.00"}"#,
            ))
            .await
            .expect("response");
        assert_problem_json(&response, expected);
        let payload = json_body(response).await;
        assert!(payload["code"].is_i64());
    }
}

#[tokio::test]
async fn relay_infrastructure_failures_never_echo_internal_detail() {
    // A store failure message can carry a DSN, schema, or pool detail. The Open
    // API caller must receive a stable problem detail instead.
    const LEAK: &str = "postgres://relay:secret@10.0.0.5/commerce pool exhausted";
    let harness = relay_harness(MockStore::with_create_error(
        OpenRechargeStoreError::Unavailable(LEAK.to_owned()),
    ));

    let response = harness
        .router
        .clone()
        .oneshot(authorized_json(
            "POST",
            "/v1/recharge/orders",
            r#"{"amount":"10.00"}"#,
        ))
        .await
        .expect("response");

    assert_problem_json(&response, StatusCode::SERVICE_UNAVAILABLE);
    let body = json_body(response).await.to_string();
    assert!(
        !body.contains("postgres://"),
        "an internal DSN must never be echoed: {body}"
    );
    assert!(
        !body.contains("secret"),
        "credential material must never be echoed: {body}"
    );
    assert!(
        body.contains("retry later"),
        "the caller still needs an actionable answer: {body}"
    );
}

#[tokio::test]
async fn relay_balance_failures_never_echo_internal_detail() {
    const LEAK: &str = "sqlx: relation acct_wallet does not exist";
    let harness = relay_harness_with_balance(
        Arc::new(MockStore::default()),
        MockBalanceStore::failing(LEAK),
    );

    let response = harness
        .router
        .clone()
        .oneshot(authorized("GET", "/v1/recharge/balance"))
        .await
        .expect("response");

    assert_problem_json(&response, StatusCode::INTERNAL_SERVER_ERROR);
    let body = json_body(response).await.to_string();
    assert!(
        !body.contains("acct_wallet"),
        "schema detail must never be echoed: {body}"
    );
    assert!(
        !body.contains("sqlx"),
        "driver detail must never be echoed: {body}"
    );
    assert!(body.contains("retry later"));
}

#[tokio::test]
async fn relay_catalog_is_scoped_to_the_api_key_owner() {
    let harness = relay_harness(Arc::new(MockStore::default()));

    let response = harness
        .router
        .clone()
        .oneshot(authorized("GET", "/v1/recharge/options"))
        .await
        .expect("response");

    assert_eq!(StatusCode::OK, response.status());
    let payload = json_body(response).await;
    assert_eq!("TOKEN_BANK", payload["data"]["pointsUnit"]);
    assert_eq!(1, harness.store.catalog_calls());
    let subject = harness.store.last_subject().expect("subject");
    assert_eq!(TENANT_ID.to_string(), subject.tenant_id);
    assert_eq!(Some(ORGANIZATION_ID.to_string()), subject.organization_id);
    assert_eq!(OWNER_USER_ID.to_string(), subject.user_id);
}

#[tokio::test]
async fn relay_coupon_redemption_is_bound_to_the_key_owner_and_validates_input() {
    let harness = relay_harness(Arc::new(MockStore::default()));

    let response = harness
        .router
        .clone()
        .oneshot(
            authorized_json(
                "POST",
                "/v1/recharge/coupons/redeem",
                r#"{"couponCode":" WELCOME ","cityCode":"310000"}"#,
            )
            .with_spoofed_identity_headers(999_999, 888_888),
        )
        .await
        .expect("response");
    assert_eq!(StatusCode::CREATED, response.status());
    let payload = json_body(response).await;
    assert_eq!("CP0001", payload["data"]["orderNo"]);
    assert_eq!("fulfilled", payload["data"]["status"]);
    assert_eq!("points_credit", payload["data"]["benefit"]["kind"]);
    assert_eq!("500", payload["data"]["benefit"]["grantPoints"]);

    {
        let state = harness.store.state.lock().expect("store lock");
        assert_eq!(1, state.coupon_calls);
        let command = state.last_coupon_command.as_ref().expect("coupon command");
        assert_eq!(TENANT_ID.to_string(), command.subject.tenant_id);
        assert_eq!(Some(ORGANIZATION_ID.to_string()), command.subject.organization_id);
        assert_eq!(OWNER_USER_ID.to_string(), command.subject.user_id);
        assert_eq!("WELCOME", command.coupon_code);
        assert_eq!(Some("310000"), command.city_code.as_deref());
    }

    let invalid_harness = relay_harness(Arc::new(MockStore::default()));
    let response = invalid_harness
        .router
        .clone()
        .oneshot(authorized_json(
            "POST",
            "/v1/recharge/coupons/redeem",
            r#"{"couponCode":"   "}"#,
        ))
        .await
        .expect("response");
    assert_problem_json(&response, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(0, invalid_harness.store.state.lock().expect("store lock").coupon_calls);

    let smuggled = relay_harness(Arc::new(MockStore::default()));
    let response = smuggled
        .router
        .clone()
        .oneshot(authorized_json(
            "POST",
            "/v1/recharge/coupons/redeem",
            r#"{"couponCode":"WELCOME","tenantId":"999"}"#,
        ))
        .await
        .expect("response");
    assert_problem_json(&response, StatusCode::BAD_REQUEST);
    assert_eq!(0, smuggled.store.state.lock().expect("store lock").coupon_calls);
}

#[tokio::test]
async fn relay_subscription_catalog_and_orders_are_scoped_to_the_key_owner() {
    let harness = relay_harness(Arc::new(MockStore::default()));

    let response = harness
        .router
        .clone()
        .oneshot(authorized("GET", "/v1/recharge/subscriptions/plans"))
        .await
        .expect("response");
    assert_eq!(StatusCode::OK, response.status());
    let payload = json_body(response).await;
    assert_eq!("101", payload["data"]["items"][0]["packageId"]);
    assert_eq!("Pro Monthly", payload["data"]["items"][0]["name"]);

    let response = harness
        .router
        .clone()
        .oneshot(authorized_json(
            "POST",
            "/v1/recharge/subscriptions/orders",
            r#"{"packageId":"101","action":"purchase","quantity":"2","paymentMethod":"alipay","idempotencyKey":"sub-1"}"#,
        ))
        .await
        .expect("response");
    assert_eq!(StatusCode::CREATED, response.status());
    let payload = json_body(response).await;
    assert_eq!("MB0001", payload["data"]["orderId"]);
    assert_eq!("Pro Monthly", payload["data"]["packageName"]);
    assert_eq!("pending", payload["data"]["status"]);

    {
        let state = harness.store.state.lock().expect("store lock");
        assert_eq!(1, state.subscription_plan_calls);
        assert_eq!(1, state.subscription_create_calls);
        let command = state
            .last_subscription_command
            .as_ref()
            .expect("subscription command");
        assert_eq!(TENANT_ID.to_string(), command.subject.tenant_id);
        assert_eq!(Some(ORGANIZATION_ID.to_string()), command.subject.organization_id);
        assert_eq!(OWNER_USER_ID.to_string(), command.subject.user_id);
        assert_eq!("101", command.package_id);
        assert_eq!(Some("purchase"), command.action.as_deref());
        assert_eq!(Some(2), command.quantity);
        assert_eq!(Some("alipay"), command.payment_method.as_deref());
        assert_eq!(Some("sub-1"), command.idempotency_key.as_deref());
    }

    {
        let mut state = harness.store.state.lock().expect("store lock");
        state.subscription_order = Some(sample_subscription_order());
    }
    let response = harness
        .router
        .clone()
        .oneshot(authorized(
            "GET",
            "/v1/recharge/subscriptions/orders/MB0001",
        ))
        .await
        .expect("response");
    assert_eq!(StatusCode::OK, response.status());
    let payload = json_body(response).await;
    assert_eq!("MB0001", payload["data"]["orderId"]);
    assert_eq!("Pro Monthly", payload["data"]["packageName"]);
    assert_eq!(
        Some("MB0001"),
        harness
            .store
            .state
            .lock()
            .expect("store lock")
            .last_subscription_order_lookup
            .as_deref()
    );

    let missing = relay_harness(Arc::new(MockStore::default()));
    let response = missing
        .router
        .clone()
        .oneshot(authorized(
            "GET",
            "/v1/recharge/subscriptions/orders/MB-404",
        ))
        .await
        .expect("response");
    assert_problem_json(&response, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn relay_subscription_order_validation_rejects_bad_quantity_and_smuggled_identity() {
    for (body, expected) in [
        (
            r#"{"packageId":"101","quantity":"0"}"#,
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        (
            r#"{"packageId":"101","ownerUserId":"999"}"#,
            StatusCode::BAD_REQUEST,
        ),
        (
            r#"{"packageId":"  "}"#,
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
    ] {
        let harness = relay_harness(Arc::new(MockStore::default()));
        let response = harness
            .router
            .clone()
            .oneshot(authorized_json(
                "POST",
                "/v1/recharge/subscriptions/orders",
                body,
            ))
            .await
            .expect("response");
        assert_problem_json(&response, expected);
        assert_eq!(
            0,
            harness
                .store
                .state
                .lock()
                .expect("store lock")
                .subscription_create_calls
        );
    }
}

/// Adds the retired identity projection headers a client might try to use.
trait SpoofedIdentityHeaders {
    fn with_spoofed_identity_headers(self, tenant_id: i64, user_id: i64) -> Self;
}

impl SpoofedIdentityHeaders for Request<Body> {
    fn with_spoofed_identity_headers(mut self, tenant_id: i64, user_id: i64) -> Self {
        let headers = self.headers_mut();
        for name in [
            "x-tenant-id",
            "x-user-id",
            "x-sdkwork-tenant-id",
            "x-sdkwork-user-id",
        ] {
            headers.insert(
                axum::http::HeaderName::from_static(name),
                axum::http::HeaderValue::from_str(&tenant_id.to_string()).expect("header"),
            );
        }
        headers.insert(
            axum::http::HeaderName::from_static("x-platform"),
            axum::http::HeaderValue::from_str(&user_id.to_string()).expect("header"),
        );
        self
    }
}
