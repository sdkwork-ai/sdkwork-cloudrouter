//! ONE live cross-service seat end-to-end chain.
//!
//! One process, one fresh disposable PostgreSQL schema, real adapters:
//!
//! ```text
//! IAM tenant/organization/member/department rows
//!   -> membership team package/plan catalog
//!   -> order store: paid team purchase order
//!   -> order settlement snapshot -> membership fulfill_paid_purchase (real term/cycle/posting rows)
//!   -> order store: add_seats order -> settlement snapshot -> membership fulfil (seats += N)
//!   -> process_due_team_credit_postings + PostgresCommerceAccountStore -> acct_token_bank_lot
//!   -> membership LOGIN department policy
//!   -> CloudRouter billing_subject_resolver_for_pool: LOGIN trigger allocates DEPT_LOGIN seat,
//!      team-seat admission resolver admits it (real SQL)
//!   -> invocation_router_with_full_pipeline:
//!        PostgresGatewayBillingStore (team credit gate, hold, settle/debit)
//!        + PostgresGatewayUsageRecorder
//!        + mock loopback upstream (real HTTP dispatch)
//!   -> usage fact attributed to billing org + membership subscription/seat; Token Bank lot debited
//!   -> paid top-up lot
//!   -> order store seat shrink with the sandbox PSP partial-refund executor
//!        -> membership shrink receipt + credit-cap posting
//!        -> process_due_team_credit_postings -> sandbox refund succeeded, top-up untouched
//!        -> same idempotency key replay: no duplicate refund/PSP work
//!   -> org Credits exhausted: second team request denied BEFORE dispatch, no usage/ledger rows
//! ```
//!
//! Run (disposable PostgreSQL; the test creates and finally drops its own schema):
//!
//! ```text
//! SDKWORK_DATABASE_TEST_POSTGRES_URL=postgresql://postgres@127.0.0.1:55451/postgres \
//!   cargo test -p sdkwork-cloudrouter-seat-e2e-tests \
//!     --test seat_cross_service_live_e2e -- --nocapture
//! ```
//!
//! The test is skipped (returns early) when the env var is absent.

use std::collections::BTreeMap;
use std::num::NonZeroUsize;
use std::sync::{Arc, Mutex};

use async_trait::async_trait;
use axum::body::Body;
use axum::extract::State;
use axum::http::{HeaderMap, Method, Request, StatusCode};
use axum::response::IntoResponse;
use axum::routing::post;
use axum::{Json, Router};
use chrono::{Duration as ChronoDuration, Utc};
use futures_util::FutureExt;
use serde_json::{json, Value};
use sqlx::postgres::PgPoolOptions;
use sqlx::{AssertSqlSafe, PgPool};
use tower::ServiceExt;

use sdkwork_account_repository_sqlx::PostgresCommerceAccountStore;
use sdkwork_account_service::GrantTokenBankLotCommand;
use sdkwork_cloudrouter_config::AppSessionConfig;
use sdkwork_cloudrouter_edge_runtime::{
    invocation_router_with_full_pipeline_and_provider_adapter_config, InvocationHttpDispatcher,
    InvocationRouterOptions, PostgresGatewayBillingStore,
};
use sdkwork_cloudrouter_http::verify_app_session_token;
use sdkwork_cloudrouter_router_service::api::{
    OpenAiAuthTokenAuthenticator, OpenAiAuthTokenError, OpenAiAuthTokenIdentity,
};
use sdkwork_cloudrouter_router_service::application::AuthenticatedApiKeyContext;
use sdkwork_cloudrouter_router_service::domain::BillingOwnerKind;
use sdkwork_cloudrouter_router_service::infrastructure::crypto::{
    HmacSha256ApiKeySecretHasher, RingAeadCredentialSecretCodec,
};
use sdkwork_cloudrouter_router_service::infrastructure::provider::RefreshableProviderSecretMapResolver;
use sdkwork_cloudrouter_router_service::infrastructure::sql::catalog::RefreshableSqlPricingCatalog;
use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::billing_subject_resolver::{
    billing_subject_resolver_for_pool, PostgresBillingSubjectResolver,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::{
    PostgresAdminUpstreamStore, PostgresGatewayUsageRecorder, PostgresPricingCatalogLoader,
};
use sdkwork_cloudrouter_router_service::ports::{
    AdminUpstreamAccountGroupMemberInput, AdminUpstreamResourceInput, AdminUpstreamStore,
    AdminUpstreamSubject, AdminUpstreamSupplierAuthMethodInput,
    AdminUpstreamSupplierEndpointInput, BillingSubjectResolver, GatewayBillingStore,
    GatewayUsageAttribution, GatewayUsageRecorder, LlmProtocolCode,
    SaveAdminUpstreamAccountCommand, SaveAdminUpstreamAccountGroupCommand,
    SaveAdminUpstreamSupplierCommand,
};
use sdkwork_cloudrouter_security::OutboundTargetPolicy;
use sdkwork_cloudrouter_test_support::{
    app_session_config, app_session_dual_token_headers, trusted_request_subject, API_KEY_PEPPER,
};
use sdkwork_contract_service::{CommerceMoney, CommerceRequestHash};
use sdkwork_order_integration_payment::StorePaymentRefundExecutorAdapter;
use sdkwork_order_repository_sqlx::{
    PostgresCommerceMembershipOrderStore, PostgresCommerceOrderStore,
};
use sdkwork_order_service::{
    CreateMembershipOrderCommand, CreateMembershipSeatShrinkRequestCommand,
    MembershipSeatExpansionQuote as OrderSeatExpansionQuote,
    MembershipTeamTermCapture as OrderTeamTermCapture,
};
use sdkwork_membership_repository_sqlx::shared::current_timestamp_string;
use sdkwork_membership_repository_sqlx::{
    process_due_team_credit_postings, AppMembershipStore, AppMembershipSubject,
    CreateTeamSeatPolicyCommand, FulfillPaidMembershipPurchaseCommand,
    MembershipSeatExpansionQuote as MembershipSeatExpansionQuoteRow,
    MembershipTeamTermCapture as MembershipTeamTermCaptureRow, PostgresCommerceMembershipStore,
};

const TENANT: i64 = 9_400_001;
const ORGANIZATION: i64 = 9_400_003;
const OWNER: i64 = 42;
const TENANT_STR: &str = "9400001";
const ORGANIZATION_STR: &str = "9400003";
const OWNER_STR: &str = "42";
const PACKAGE_EXTERNAL_ID: i64 = 1001;
const PACKAGE_EXTERNAL_ID_STR: &str = "1001";
const MODEL: &str = "gpt-5.6-sol";
const CATALOG_KEY: &str = "openai/gpt-5.6-sol";
const DEFAULT_GROUP_CODE: &str = "default-group";
const SUPPLIER_CODE: &str = "openrouter";
const REQUESTED_AT: &str = "2026-12-18T00:00:00.000Z";
const TEST_NOW_UNIX_SECONDS: i64 = 1_800_000_001;
const SIGNED_TOKEN_ISSUED_AT: i64 = 1_800_000_000;

const CLOUDROUTER_BASELINE: &str =
    include_str!("../../../database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql");
const GATEWAY_IAM_BASELINE: &str = include_str!(
    "../../../database/modules/gateway-iam/ddl/baseline/postgres/0001_gateway_iam_baseline.sql"
);
const MODELS_BASELINE: &str =
    include_str!("../../../../sdkwork-models/database/ddl/baseline/postgres/0001_sdkwork-models_baseline.sql");
const MEMBERSHIP_BASELINE: &str = include_str!(
    "../../../../sdkwork-membership/database/ddl/baseline/postgres/0001_membership_baseline.sql"
);
const ORDER_BASELINE: &str =
    include_str!("../../../../sdkwork-order/database/ddl/baseline/postgres/0001_order_baseline.sql");
const PAYMENT_BASELINE: &str = include_str!(
    "../../../../sdkwork-payment/database/ddl/baseline/postgres/0001_payment_baseline.sql"
);
const ACCOUNT_BASELINE: &str = include_str!(
    "../../../../sdkwork-account/database/ddl/baseline/postgres/0001_account_baseline.sql"
);
const IAM_BASELINE: &str = include_str!(
    "../../../../sdkwork-iam/database/ddl/baseline/postgres/0001_iam_baseline.sql"
);

fn database_url() -> Option<String> {
    std::env::var("SDKWORK_DATABASE_TEST_POSTGRES_URL")
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn quote_identifier(value: &str) -> String {
    format!("\"{}\"", value.replace('"', "\"\""))
}

fn compact_debug<T: std::fmt::Debug>(value: T) -> String {
    format!("{value:?}")
}

struct TestSchema {
    pool: PgPool,
    database_url: String,
    schema: String,
}

impl TestSchema {
    async fn create(label: &str) -> Option<Self> {
        let database_url = database_url()?;
        let schema = format!(
            "{label}_{}_{}",
            std::process::id(),
            Utc::now().timestamp_micros()
        );
        let admin = PgPoolOptions::new()
            .max_connections(1)
            .connect(&database_url)
            .await
            .expect("connect disposable PostgreSQL");
        // The disposable database is owned by this test. Remove schemas a
        // previous failed run left behind (they also hold the pg_trgm
        // extension installation, which can only live in one schema).
        let leftover_pattern = format!("{label}_%");
        let leftovers: Vec<String> = sqlx::query_scalar(
            "SELECT nspname FROM pg_namespace WHERE nspname LIKE $1",
        )
        .bind(&leftover_pattern)
        .fetch_all(&admin)
        .await
        .expect("list leftover seat e2e schemas");
        for leftover in leftovers {
            sqlx::query(AssertSqlSafe(format!(
                "DROP SCHEMA IF EXISTS {} CASCADE",
                quote_identifier(&leftover)
            )))
            .execute(&admin)
            .await
            .expect("drop leftover seat e2e schema");
        }
        sqlx::query(AssertSqlSafe(format!(
            "CREATE SCHEMA {}",
            quote_identifier(&schema)
        )))
        .execute(&admin)
        .await
        .expect("create disposable schema");
        // The CloudRouter baseline creates a `gin_trgm_ops` index before its
        // own trailing `CREATE EXTENSION pg_trgm` statement, so the extension
        // must already exist in this database (install it in `public`).
        sqlx::query("CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public")
            .execute(&admin)
            .await
            .expect("install pg_trgm extension");
        admin.close().await;

        // `public` stays after the disposable schema: the CloudRouter baseline
        // uses the shared `pg_trgm` extension, which lives in `public`.
        let schema_for_connections = schema.clone();
        let pool = PgPoolOptions::new()
            .max_connections(16)
            .after_connect(move |connection, _metadata| {
                let schema = schema_for_connections.clone();
                Box::pin(async move {
                    sqlx::query(AssertSqlSafe(format!(
                        "SET search_path TO {}, public",
                        quote_identifier(&schema)
                    )))
                    .execute(&mut *connection)
                    .await?;
                    Ok(())
                })
            })
            .connect(&database_url)
            .await
            .expect("connect disposable schema");

        // Every participating module's real schema in this one schema. The
        // baselines are idempotent CREATE TABLE IF NOT EXISTS scripts; combined
        // here exactly like the runtime image does on one federated database.
        // Account goes first: the CloudRouter baseline contains statements that
        // reference acct_* tables (e.g. the settlement ledger link).
        let schema_prefix = format!("{}.", quote_identifier(&schema));
        for (label, sql) in [
            ("account baseline", ACCOUNT_BASELINE),
            ("cloudrouter baseline", CLOUDROUTER_BASELINE),
            ("gateway-iam baseline", GATEWAY_IAM_BASELINE),
            ("sdkwork-models baseline", MODELS_BASELINE),
            ("membership baseline", MEMBERSHIP_BASELINE),
            ("order baseline", ORDER_BASELINE),
            ("payment baseline", PAYMENT_BASELINE),
            ("iam baseline", IAM_BASELINE),
        ] {
            // Some dumped baselines carry the production schema qualifier
            // (`sdkwork_ai_prod.`); redirect every object into the disposable
            // test schema so unqualified queries resolve to one schema.
            let sql = sql.replace("sdkwork_ai_prod.", &schema_prefix);
            sqlx::raw_sql(AssertSqlSafe(sql))
                .execute(&pool)
                .await
                .unwrap_or_else(|error| panic!("apply {label}: {error}"));
        }
        for (label, sql) in [
            (
                "cloudrouter 0020",
                include_str!("../../../database/migrations/postgres/0020_upstream_account_group_default_flag.up.sql"),
            ),
            (
                "cloudrouter 0025",
                include_str!("../../../database/migrations/postgres/0025_upstream_account_group_model_lists.up.sql"),
            ),
            (
                "cloudrouter 0026",
                include_str!("../../../database/migrations/postgres/0026_add_upstream_supplier_model_lists.up.sql"),
            ),
            (
                "cloudrouter 0027",
                include_str!("../../../database/migrations/postgres/0027_add_upstream_supplier_endpoint_vendors.up.sql"),
            ),
            (
                "cloudrouter 0028",
                include_str!("../../../database/migrations/postgres/0028_add_upstream_supplier_default_base_url.up.sql"),
            ),
            (
                "cloudrouter 0030",
                include_str!("../../../database/migrations/postgres/0030_add_upstream_account_base_urls.up.sql"),
            ),
            (
                "membership 0004",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0004_membership_team_seats.up.sql"),
            ),
            (
                "membership 0005",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0005_membership_team_organization_binding.up.sql"),
            ),
            (
                "membership 0014",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0014_membership_team_seat_suspension.up.sql"),
            ),
            (
                "membership 0015",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0015_membership_team_seat_claims.up.sql"),
            ),
            (
                "membership 0016",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0016_membership_team_seat_export_audit.up.sql"),
            ),
            (
                "membership 0017",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0017_membership_team_term.up.sql"),
            ),
            (
                "membership 0018",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0018_membership_team_credit_issuance.up.sql"),
            ),
            (
                "membership 0019",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0019_membership_team_seat_shrink.up.sql"),
            ),
            (
                "membership 0020",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0020_membership_team_seat_shrink_periods.up.sql"),
            ),
            (
                "membership 0021",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0021_membership_team_seat_first_source.up.sql"),
            ),
            (
                "membership 0022",
                include_str!("../../../../sdkwork-membership/database/migrations/postgres/0022_membership_bulk_release_idempotency_and_refund_credit_cap.up.sql"),
            ),
            (
                "order 0038",
                include_str!("../../../../sdkwork-order/database/migrations/postgres/0038_membership_team_term_quote.up.sql"),
            ),
            (
                "order 0039",
                include_str!("../../../../sdkwork-order/database/migrations/postgres/0039_membership_seat_shrink_requests.up.sql"),
            ),
            (
                "order 0040",
                include_str!("../../../../sdkwork-order/database/migrations/postgres/0040_membership_seat_shrink_refund_execution.up.sql"),
            ),
            (
                "order 0041",
                include_str!("../../../../sdkwork-order/database/migrations/postgres/0041_membership_seat_shrink_multi_period.up.sql"),
            ),
        ] {
            sqlx::raw_sql(sql)
                .execute(&pool)
                .await
                .unwrap_or_else(|error| panic!("apply {label}: {error}"));
        }

        // Same baseline-parity patch the membership live SQL tests apply: the
        // checked-in baseline predates the storefront visibility columns the
        // current catalog queries reference.
        sqlx::raw_sql(
            "ALTER TABLE membership_plan ADD COLUMN IF NOT EXISTS visible_on_storefront BOOLEAN NOT NULL DEFAULT TRUE; \
             CREATE TABLE IF NOT EXISTS membership_catalog_visibility (\
                 tenant_id TEXT NOT NULL, \
                 organization_id TEXT NOT NULL DEFAULT '0', \
                 audience TEXT NOT NULL, \
                 visible BOOLEAN NOT NULL DEFAULT TRUE\
             );",
        )
        .execute(&pool)
        .await
        .expect("apply membership catalog visibility schema patch");

        Some(Self {
            pool,
            database_url,
            schema,
        })
    }

    async fn cleanup(self) {
        self.pool.close().await;
        let admin = PgPoolOptions::new()
            .max_connections(1)
            .connect(&self.database_url)
            .await
            .expect("reconnect disposable PostgreSQL");
        sqlx::query(AssertSqlSafe(format!(
            "DROP SCHEMA IF EXISTS {} CASCADE",
            quote_identifier(&self.schema)
        )))
        .execute(&admin)
        .await
        .expect("drop disposable schema");
        admin.close().await;
    }
}

// ---------------------------------------------------------------------------
// IAM rows consumed by membership's real Sqlx IAM directory and by the
// CloudRouter billing-subject / seat-admission projection.
// ---------------------------------------------------------------------------

async fn seed_iam(pool: &PgPool, now: &str) -> Result<(), String> {
    sqlx::query(
        "INSERT INTO iam_tenant (id, code, name, status, created_at, updated_at)
         VALUES ($1, 'seat_xsvc_e2e', 'Seat Cross-Service E2E', 'active', $2, $2)",
    )
    .bind(TENANT_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    for (user_id, username) in [(OWNER_STR, "seat-owner"), ("43", "seat-member")] {
        sqlx::query(
            "INSERT INTO iam_user
                (id, tenant_id, username, display_name, status, created_at, updated_at)
             VALUES ($1, $2, $3, $3, 'active', $4, $4)",
        )
        .bind(user_id)
        .bind(TENANT_STR)
        .bind(username)
        .bind(now)
        .execute(pool)
        .await
        .map_err(compact_debug)?;
    }

    sqlx::query(
        "INSERT INTO iam_organization
            (id, tenant_id, code, name, organization_kind, tenant_boundary_kind,
             data_boundary_kind, verification_status, path, status, created_at, updated_at)
         VALUES ($1, $2, 'seat-e2e-org', 'Seat E2E Organization', 'enterprise',
                 'single_tenant', 'organization', 'verified', '/', 'active', $3, $3)",
    )
    .bind(ORGANIZATION_STR)
    .bind(TENANT_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    // owner (ADMIN/OWNER grants TEAM_SEAT_MANAGE) + a plain member.
    for (membership_id, user_id, kind, primary) in [
        ("m-owner", OWNER_STR, "owner", 1),
        ("m-member", "43", "member", 0),
    ] {
        sqlx::query(
            "INSERT INTO iam_organization_membership
                (id, tenant_id, organization_id, user_id, membership_kind, display_name,
                 is_primary, status, joined_at, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8, $8, $8)",
        )
        .bind(membership_id)
        .bind(TENANT_STR)
        .bind(ORGANIZATION_STR)
        .bind(user_id)
        .bind(kind)
        .bind(format!("Seat E2E {kind}"))
        .bind(primary)
        .bind(now)
        .execute(pool)
        .await
        .map_err(compact_debug)?;
    }

    sqlx::query(
        "INSERT INTO iam_department
            (id, tenant_id, organization_id, parent_department_id, code, name,
             department_kind, path, status, created_at, updated_at)
         VALUES ('dept-eng', $1, $2, NULL, 'eng', 'Engineering', 'department',
                 '/eng', 'active', $3, $3)",
    )
    .bind(TENANT_STR)
    .bind(ORGANIZATION_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        "INSERT INTO iam_department_closure
            (id, tenant_id, organization_id, ancestor_department_id,
             descendant_department_id, depth, created_at)
         VALUES ('closure-eng', $1, $2, 'dept-eng', 'dept-eng', 0, $3)",
    )
    .bind(TENANT_STR)
    .bind(ORGANIZATION_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    let effective_from = (Utc::now() - ChronoDuration::hours(1))
        .format("%Y-%m-%dT%H:%M:%S%.6fZ")
        .to_string();
    for (assignment_id, membership_id, user_id) in [
        ("assign-owner-eng", "m-owner", OWNER_STR),
        ("assign-member-eng", "m-member", "43"),
    ] {
        sqlx::query(
            "INSERT INTO iam_department_assignment
                (id, tenant_id, organization_id, organization_membership_id, department_id,
                 user_id, assignment_kind, is_primary, effective_from, effective_to,
                 status, created_at, updated_at)
             VALUES ($1, $2, $3, $4, 'dept-eng', $5, 'member', 1, $6, NULL,
                     'active', $7, $7)",
        )
        .bind(assignment_id)
        .bind(TENANT_STR)
        .bind(ORGANIZATION_STR)
        .bind(membership_id)
        .bind(user_id)
        .bind(&effective_from)
        .bind(now)
        .execute(pool)
        .await
        .map_err(compact_debug)?;
    }

    // Canonical IAM RBAC evidence for `resolve_organization_management_scope`:
    // active tenant membership + a role granting the seat-manage permission,
    // bound to the owner with full-organization data scope.
    for (id, user_id) in [("tm-owner", OWNER_STR), ("tm-member", "43")] {
        sqlx::query(
            "INSERT INTO iam_tenant_member
                (id, tenant_id, user_id, member_kind, status, joined_at, created_at, updated_at)
             VALUES ($1, $2, $3, 'member', 'active', $4, $4, $4)",
        )
        .bind(id)
        .bind(TENANT_STR)
        .bind(user_id)
        .bind(now)
        .execute(pool)
        .await
        .map_err(compact_debug)?;
    }
    sqlx::query(
        "INSERT INTO iam_permission (id, code, name, resource, action, created_at)
         VALUES ('perm-seat-manage', 'commerce.memberships.seats.manage',
                 'Manage team seats', 'commerce.memberships', 'seats.manage', $1)",
    )
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    sqlx::query(
        "INSERT INTO iam_role
            (id, tenant_id, organization_id, code, name, status, role_class, standard,
             created_at, updated_at)
         VALUES ('role-seat-admin', $1, '0', 'seat_admin', 'Seat Admin', 'active',
                 'domain_standard', 1, $2, $2)",
    )
    .bind(TENANT_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    sqlx::query(
        "INSERT INTO iam_role_permission (id, tenant_id, role_id, permission_id, created_at)
         VALUES ('rp-seat-admin', $1, 'role-seat-admin', 'perm-seat-manage', $2)",
    )
    .bind(TENANT_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    sqlx::query(
        "INSERT INTO iam_role_binding
            (id, tenant_id, organization_id, role_id, principal_kind, principal_id,
             scope_kind, scope_id, effect, condition_json, status, created_at, updated_at,
             data_scope_kind, effective_from, effective_to)
         VALUES ('rb-seat-admin-owner', $1, $2, 'role-seat-admin', 'user', $3,
                 'organization', $2, 'allow', NULL, 'active', $4, $4,
                 'organization', NULL, NULL)",
    )
    .bind(TENANT_STR)
    .bind(ORGANIZATION_STR)
    .bind(OWNER_STR)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    Ok(())
}

/// A tenant-level IAM membership row (`organization_id = '0'`) is the tenant
/// sentinel, never a commercial organization. It must not turn an unbound
/// personal credential into `team(0)` or resolve a numeric organization scope.
#[tokio::test]
async fn zero_organization_iam_membership_row_keeps_unbound_key_personal() {
    let Some(ctx) = TestSchema::create("seat_orgzero_e2e").await else {
        eprintln!(
            "skipping zero-organization IAM membership e2e: SDKWORK_DATABASE_TEST_POSTGRES_URL is not set"
        );
        return;
    };
    let outcome = std::panic::AssertUnwindSafe(run_zero_organization_membership(&ctx))
        .catch_unwind()
        .await;
    ctx.cleanup().await;
    match outcome {
        Ok(Ok(())) => {}
        Ok(Err(message)) => panic!("zero-organization IAM membership e2e failed: {message}"),
        Err(panic) => std::panic::resume_unwind(panic),
    }
}

async fn run_zero_organization_membership(ctx: &TestSchema) -> Result<(), String> {
    sqlx::query(
        "INSERT INTO iam_organization_membership
            (id, tenant_id, organization_id, user_id, membership_kind, display_name,
             is_primary, status, joined_at, created_at, updated_at)
         VALUES ('m-tenant-sentinel', $1, '0', $2, 'member', 'Tenant Sentinel', 1,
                 'active', NOW(), NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    let resolver = PostgresBillingSubjectResolver::new(ctx.pool.clone());
    let mut context = auth_context();
    context.organization_id = 0;
    let resolved = resolver
        .resolve(&context)
        .await
        .map_err(|error| format!("resolve unbound billing subject: {error:?}"))?;
    if resolved.kind != BillingOwnerKind::Personal || resolved.organization_id != 0 {
        return Err(format!(
            "an organization_id = 0 IAM membership row must not make an unbound key a team subject, got kind={:?} organization_id={}",
            resolved.kind, resolved.organization_id
        ));
    }
    context.organization_id = 1;
    match resolver.resolve(&context).await {
        Err(sdkwork_cloudrouter_router_service::ports::BillingSubjectError::MembershipRequired {
            organization_id,
        }) if organization_id == 1 => Ok(()),
        other => Err(format!(
            "the tenant sentinel membership row must not resolve a numeric organization scope, got {other:?}"
        )),
    }
}

async fn seed_membership_catalog(pool: &PgPool) -> Result<(), String> {
    sqlx::query(
        "INSERT INTO membership_package_group
            (id, tenant_id, organization_id, category, audience, external_id, group_no, name,
             billing_cycle, duration_days, sort_weight, status, created_at, updated_at)
         VALUES ('group-team-month', $1, '0', 'token', 'team', 1, 'group-team-month',
                 'Team Monthly', 'month', 30, 0, 'active', NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        "INSERT INTO membership_plan
            (id, tenant_id, organization_id, category, audience, plan_no, name, rank, status,
             created_at, updated_at)
         VALUES ('plan-team', $1, '0', 'token', 'team', 'team-plan', 'Team Plan', 1, 'active',
                 NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        "INSERT INTO membership_package
            (id, tenant_id, organization_id, category, audience, external_id, package_no,
             package_group_id, plan_id, name, sku_id, price_amount, currency_code, price_unit,
             seat_min, seat_max, seat_points_amount, point_amount, discount, duration_days,
             recurrence_cycle, sort_weight, status, seat_credit_monthly_amount,
             seat_credit_policy_version, created_at, updated_at)
         VALUES ('pkg-team-month', $1, '0', 'token', 'team', $2, 'team-month',
                 'group-team-month', 'plan-team', 'Team Monthly', 'sku-team-month',
                 '99.00', 'CNY', 'seat', 5, 20, 1000, 0, 100, 30, 'month', 0, 'active',
                 50000000, 'team-credit-v1', NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(PACKAGE_EXTERNAL_ID)
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    Ok(())
}

// ---------------------------------------------------------------------------
// CloudRouter routing/pricing topology (admin store + fixture rows copied from
// the per_api_chain chat e2e harness, scoped to the team organization).
// ---------------------------------------------------------------------------

fn upstream_subject() -> AdminUpstreamSubject {
    AdminUpstreamSubject {
        tenant_id: TENANT,
        organization_id: ORGANIZATION,
        operator_id: 300_001,
        operator_type: 1,
    }
}

fn resource(resource_code: &str) -> AdminUpstreamResourceInput {
    AdminUpstreamResourceInput {
        resource_code: resource_code.to_owned(),
        resource_group_code: String::new(),
        grant_type: "allow".to_owned(),
        priority: 10,
        status: 1,
    }
}

async fn seed_routing_topology(
    pool: &PgPool,
    codec: Arc<RingAeadCredentialSecretCodec>,
    provider_base_url: &str,
) -> Result<(), String> {
    std::env::set_var("SDKWORK_CLOUDROUTER_UPSTREAM_BASE_URL_ALLOW_LOOPBACK", "1");

    sqlx::query(
        r#"
        INSERT INTO ai_model (
            id, uuid, tenant_id, organization_id, data_scope, status, metadata,
            catalog_key, model, display_name, vendor_code, vendor_name_snapshot,
            family_code, capability, capabilities, modalities, input_modalities,
            output_modalities, api_format, context_tokens, max_output_tokens,
            supports_streaming, supports_tools, supports_json_schema,
            usage_scopes, coding_visible, rank_score, release_stage, shelf_state,
            routing_state, description
        ) VALUES (
            97_001, 'seat-e2e-model-gpt-5.6-sol', 0, 0, 1, 1, '{}'::jsonb,
            'openai/gpt-5.6-sol', 'gpt-5.6-sol', 'GPT-5.6 Sol', 'openai', 'OpenAI',
            'gpt-5.6', 1, '["chat"]'::jsonb, '["text"]'::jsonb, '["text"]'::jsonb,
            '["text"]'::jsonb, 'openai_chat_completions', 120000, 32768,
            true, true, true, '[]'::jsonb, true, 1220, 1, 1,
            1, 'Seat E2E chat model'
        )"#,
    )
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        r#"
        INSERT INTO ai_resource (
            id, uuid, tenant_id, organization_id, data_scope, status, metadata,
            resource_code, resource_type, route_kind, display_name, vendor_code, modality_code,
            api_code, model_code, catalog_key, model, provider_native_model, sort_order
        ) VALUES (
            98_001, 'seat-e2e-resource-gpt-5.6-sol', 0, 0, 1, 1, '{}'::jsonb,
            'model:gpt-5.6-sol', 'model_api', 'model', 'GPT-5.6 Sol', 'openai', 'chat',
            'openai.chat_completions', 'gpt-5.6-sol', 'openai/gpt-5.6-sol', 'gpt-5.6-sol',
            'gpt-5.6-sol', 10
        )"#,
    )
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        r#"
        INSERT INTO ai_resource_group (
            id, uuid, tenant_id, organization_id, data_scope, status,
            group_code, group_name, group_type, selection_mode
        ) VALUES (
            96_001, 'seat-e2e-resource-group-llm', 0, 0, 1, 1,
            'model:gpt-5.6-sol', 'Seat E2E LLM resources', 'llm', 'explicit'
        )"#,
    )
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        r#"
        INSERT INTO ai_resource_group_item (
            id, uuid, tenant_id, organization_id, data_scope, status,
            resource_group_id, resource_group_code, item_type, resource_id, resource_code
        ) VALUES (
            95_001, 'seat-e2e-resource-group-item', 0, 0, 1, 1,
            96_001, 'model:gpt-5.6-sol', 'resource', 98_001, 'model:gpt-5.6-sol'
        )"#,
    )
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    let store = PostgresAdminUpstreamStore::new(pool.clone(), codec);
    let subject = upstream_subject();

    let supplier = store
        .save_supplier(SaveAdminUpstreamSupplierCommand {
            subject: subject.clone(),
            supplier_id: None,
            expected_version: None,
            uuid: "seat-e2e-supplier-openrouter".to_owned(),
            supplier_code: SUPPLIER_CODE.to_owned(),
            default_vendor_code: Some("openai".to_owned()),
            supported_vendor_codes: vec!["openai".to_owned()],
            default_base_url: Some(provider_base_url.to_owned()),
            supplier_name: "OpenRouter Seat E2E".to_owned(),
            display_name: "OpenRouter Seat E2E".to_owned(),
            description: Some("Seat E2E upstream".to_owned()),
            supplier_type: "official".to_owned(),
            adapter_code: "openai".to_owned(),
            protocol_code: "openai".to_owned(),
            protocols: vec![
                sdkwork_cloudrouter_router_service::ports::AdminLlmProtocolConfig {
                    protocol_code: LlmProtocolCode::OpenaiChatCompletions,
                    base_url: provider_base_url.to_owned(),
                },
            ],
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            website_url: None,
            docs_url: None,
            region_code: Some("global".to_owned()),
            environment: 0,
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .map_err(compact_debug)?;

    store
        .replace_supplier_auth_methods(
            subject.clone(),
            supplier.id,
            supplier.version,
            vec![AdminUpstreamSupplierAuthMethodInput {
                auth_method_code: "api-key".to_owned(),
                auth_method_name: "API key".to_owned(),
                auth_type: "api_key".to_owned(),
                config_schema: json!({"type": "string"}),
                runtime_auth_config: json!({
                    "credentialTransport": "bearer",
                    "defaultHeaders": {}
                }),
                priority: 10,
                status: 1,
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .map_err(compact_debug)?;

    store
        .replace_supplier_endpoints(
            subject.clone(),
            supplier.id,
            supplier.version + 1,
            vec![AdminUpstreamSupplierEndpointInput {
                endpoint_code: "global".to_owned(),
                endpoint_name: "Global API".to_owned(),
                base_url: provider_base_url.to_owned(),
                protocol_code: Some("openai".to_owned()),
                region_code: Some("global".to_owned()),
                environment: 0,
                priority: 10,
                routing_weight: 100,
                timeout_ms: Some(30_000),
                status: 1,
                vendor_codes: vec!["openai".to_owned()],
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .map_err(compact_debug)?;

    store
        .replace_supplier_resources(
            subject.clone(),
            supplier.id,
            supplier.version + 2,
            vec![resource("model:gpt-5.6-sol")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .map_err(compact_debug)?;

    let account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "seat-e2e-account".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: None,
            default_base_url: Some(provider_base_url.to_owned()),
            protocols: vec![
                sdkwork_cloudrouter_router_service::ports::AdminLlmProtocolConfig {
                    protocol_code: LlmProtocolCode::OpenaiChatCompletions,
                    base_url: provider_base_url.to_owned(),
                },
            ],
            account_code: "seat-e2e-account".to_owned(),
            account_name: "Seat E2E Account".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(0),
            region_code: Some("global".to_owned()),
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: Some(30_000),
            status: 1,
            billing_mode: "prepay".to_owned(),

            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: Some("sk-seat-e2e-account-secret".to_owned()),
            requested_at: REQUESTED_AT.to_owned(),

            memberships: Some(Vec::new()),})
        .await
        .map_err(compact_debug)?;

    let effective_from = chrono::DateTime::parse_from_rfc3339("2026-01-01T00:00:00Z")
        .expect("parse plan effective from")
        .with_timezone(&Utc);
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_pricing_plan (
            id, uuid, tenant_id, organization_id, data_scope, status, metadata,
            plan_code, plan_name, base_price_side, currency_code, fallback_policy,
            rounding_mode, minimum_charge_amount, effective_from
        ) VALUES (
            99_041, 'seat-e2e-standard-plan', $1, $2, 0, 1, '{}'::jsonb,
            'standard', 'Standard plan', 'official_reference', 'USD', 'fail_closed',
            'half_up', 0, $3
        )"#,
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .bind(effective_from)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        r#"
        INSERT INTO cloudrouter_pricing_rule (
            id, uuid, tenant_id, organization_id, data_scope, status, pricing_plan_id,
            rule_code, product_code, operation_code, meter_code, provider_code, region_code,
            catalog_key, formula_mode, multiplier, markup_amount, unit_price_override,
            conditions, schedule, priority, effective_from
        ) VALUES (
            99_051, 'seat-e2e-standard-rule', $1, $2, 0, 1, 99_041,
            'default', NULL, NULL, NULL, NULL, NULL,
            NULL, 'multiplier_markup', 1.000000000000, 0, NULL,
            '[]'::jsonb, NULL, 10, $3
        )"#,
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .bind(effective_from)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    let group = store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: None,
            expected_version: None,
            uuid: "seat-e2e-default-group".to_owned(),
            group_code: DEFAULT_GROUP_CODE.to_owned(),
            group_name: "Seat E2E default group".to_owned(),
            description: None,
            group_type: "mixed".to_owned(),
            routing_strategy: "failover".to_owned(),
            fallback_mode: "cross_supplier".to_owned(),
            priority: 10,
            sale_multiplier: "1.000000000000".to_owned(),
            environment: Some(1),
            supported_vendors: Vec::new(),
            supported_models: Vec::new(),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule: sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns {
                time_zone: String::new(),
                peak_windows: "[]".to_owned(),
                holiday_dates: "[]".to_owned(),
            },
            is_default: true,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .map_err(compact_debug)?;

    store
        .replace_account_group_members(
            subject.clone(),
            group.id,
            group.version,
            vec![AdminUpstreamAccountGroupMemberInput {
                account_id: account.id,
                priority: 10,
                routing_weight: 100,
                enabled: true,
                status: 1,
                supported_models: Vec::new(),
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .map_err(compact_debug)?;

    store
        .replace_account_group_resources(
            subject.clone(),
            group.id,
            group.version + 1,
            vec![resource("model:gpt-5.6-sol")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .map_err(compact_debug)?;

    store
        .replace_account_resources(
            subject.clone(),
            account.id,
            account.version,
            vec![resource("model:gpt-5.6-sol")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .map_err(compact_debug)?;

    seed_pricing(pool, account.id).await?;
    Ok(())
}

async fn seed_pricing(pool: &PgPool, account_id: i64) -> Result<(), String> {
    let now = sqlx::query_scalar::<_, chrono::DateTime<Utc>>("SELECT CURRENT_TIMESTAMP")
        .fetch_one(pool)
        .await
        .map_err(compact_debug)?;
    sqlx::query(
        r#"
        INSERT INTO pricing_import_run (
            id, uuid, tenant_id, organization_id, user_id, request_id, trace_id, payload_hash,
            status, source_system, source_catalog_version, source_hash, import_state,
            row_count, accepted_count, rejected_count, staged_at
        ) VALUES (
            99_001, 'seat-e2e-import-run', $1, $2, 0, 'e2e', 'e2e', 'e2e', 1,
            'e2e', 'e2e', 'e2e', 'activated', 3, 3, 0, $3
        )"#,
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .bind(now)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    for (id, uuid, price_book_code, price_side) in [
        (99_011_i64, "seat-e2e-official-book", "official", "official_reference"),
        (99_012_i64, "seat-e2e-upstream-book", "upstream", "upstream_cost"),
    ] {
        sqlx::query(
            r#"
            INSERT INTO pricing_price_book (
                id, uuid, tenant_id, organization_id, data_scope, status, import_run_id,
                namespace_code, price_book_code, price_book_version, price_side, source_system,
                vendor_code, region_code, source_catalog_version, source_hash, lifecycle_state,
                currency_code, effective_from
            ) VALUES (
                $1, $2, $3, $4, 1, 1, 99_001,
                'e2e', $5, '1', $6, 'e2e',
                'openai', 'global', 'e2e', 'e2e', 'active', 'USD', $7
            )"#,
        )
        .bind(id)
        .bind(uuid)
        .bind(TENANT)
        .bind(ORGANIZATION)
        .bind(price_book_code)
        .bind(price_side)
        .bind(now)
        .execute(pool)
        .await
        .map_err(compact_debug)?;
    }

    for (offset, meter, official, upstream) in [
        (0_i64, "llm_input_token", "0.150000", "0.110000"),
        (1_i64, "llm_output_token", "0.600000", "0.440000"),
        (2_i64, "llm_cache_read_token", "0.075000", "0.055000"),
    ] {
        sqlx::query(
            r#"
            INSERT INTO pricing_rate (
                id, uuid, tenant_id, organization_id, data_scope, status, price_book_id,
                rate_code, rate_hash, product_code, product_kind, product_display_name,
                operation_code, operation_kind, operation_display_name,
                meter_code, meter_display_name, quantity_kind, unit_code,
                vendor_code, provider_code, region_code, resource_type, resource_code,
                catalog_key, api_format, billability, charge_timing, calculation_mode,
                quantity_aggregation, unit_size, unit_price, minimum_quantity, currency_code,
                priority, effective_from, source_url, source_observed_at
            ) VALUES (
                $1, $2, $3, $4, 1, 1, 99_011,
                $5, $5, 'gpt-5.6-sol', 'model', 'GPT-5.6 Sol',
                $6, 'meter', $7,
                $6, $7, 'token', 'token',
                'openai', '', 'global', 'model', 'model:gpt-5.6-sol',
                $8, 'openai_responses', 'chargeable', 'usage_reported', 'per_unit',
                'sum', 1000000, $9::numeric, 0, 'USD',
                1, $10, 'e2e', $10
            )"#,
        )
        .bind(99_021_i64 + offset)
        .bind(format!("seat-e2e-official-{meter}"))
        .bind(TENANT)
        .bind(ORGANIZATION)
        .bind(meter)
        .bind(meter)
        .bind(format!("official-{meter}"))
        .bind(CATALOG_KEY)
        .bind(official)
        .bind(now)
        .execute(pool)
        .await
        .map_err(compact_debug)?;

        sqlx::query(
            r#"
            INSERT INTO pricing_rate (
                id, uuid, tenant_id, organization_id, data_scope, status, price_book_id,
                rate_code, rate_hash, product_code, product_kind, product_display_name,
                operation_code, operation_kind, operation_display_name,
                meter_code, meter_display_name, quantity_kind, unit_code,
                vendor_code, provider_code, account_id, region_code, resource_type, resource_code,
                catalog_key, api_format, billability, charge_timing, calculation_mode,
                quantity_aggregation, unit_size, unit_price, minimum_quantity, currency_code,
                priority, effective_from, source_url, source_observed_at
            ) VALUES (
                $1, $2, $3, $4, 1, 1, 99_012,
                $5, $5, 'gpt-5.6-sol', 'model', 'GPT-5.6 Sol',
                $6, 'meter', $7,
                $6, $7, 'token', 'token',
                'openai', $11, $12, 'global', 'model', 'model:gpt-5.6-sol',
                $8, 'openai_responses', 'chargeable', 'usage_reported', 'per_unit',
                'sum', 1000000, $9::numeric, 0, 'USD',
                1, $10, 'e2e', $10
            )"#,
        )
        .bind(99_031_i64 + offset)
        .bind(format!("seat-e2e-upstream-{meter}"))
        .bind(TENANT)
        .bind(ORGANIZATION)
        .bind(meter)
        .bind(meter)
        .bind(format!("upstream-{meter}"))
        .bind(CATALOG_KEY)
        .bind(upstream)
        .bind(now)
        .bind(SUPPLIER_CODE)
        .bind(account_id)
        .execute(pool)
        .await
        .map_err(compact_debug)?;
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Mock upstream provider (loopback) - counts real HTTP dispatch attempts.
// ---------------------------------------------------------------------------

#[derive(Clone, Default)]
struct CapturedUpstreamRequest {
    authorization: Option<String>,
    body: Value,
}

#[derive(Clone)]
struct MockProvider {
    captured: Arc<Mutex<Vec<CapturedUpstreamRequest>>>,
    marker: &'static str,
}

async fn start_mock_provider(marker: &'static str) -> (MockProvider, String) {
    let provider = MockProvider {
        captured: Arc::new(Mutex::new(Vec::new())),
        marker,
    };
    let state = provider.clone();
    let app = Router::new()
        .route("/v1/chat/completions", post(mock_chat_handler))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .expect("bind mock provider");
    let addr = listener.local_addr().expect("mock provider addr");
    let base_url = format!("http://{addr}");
    tokio::spawn(async move {
        axum::serve(listener, app).await.expect("mock provider serve");
    });
    for _ in 0..100 {
        if tokio::net::TcpStream::connect(addr).await.is_ok() {
            return (provider, base_url);
        }
        tokio::time::sleep(std::time::Duration::from_millis(10)).await;
    }
    panic!("mock provider failed to start accepting connections");
}

async fn mock_chat_handler(
    State(provider): State<MockProvider>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> (StatusCode, Json<Value>) {
    provider
        .captured
        .lock()
        .expect("captured lock")
        .push(CapturedUpstreamRequest {
            authorization: headers
                .get("authorization")
                .and_then(|value| value.to_str().ok())
                .map(str::to_owned),
            body,
        });
    (
        StatusCode::OK,
        Json(json!({
            "id": format!("chatcmpl-e2e-{}", provider.marker),
            "object": "chat.completion",
            "model": MODEL,
            "choices": [{
                "index": 0,
                "message": {"role": "assistant", "content": "pong"},
                "finish_reason": "stop"
            }],
            "usage": {"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8}
        })),
    )
}

// ---------------------------------------------------------------------------
// Real auth-token verification (dual token) for the invocation pipeline.
// ---------------------------------------------------------------------------

struct SeatE2EAuthTokenAuthenticator {
    config: AppSessionConfig,
    now_unix_seconds: i64,
}

fn openai_auth_error(status: StatusCode, code: &str, message: &str) -> OpenAiAuthTokenError {
    let body = json!({"error": {"message": message, "type": "invalid_request_error", "code": code}});
    Box::new((status, Json(body)).into_response())
}

#[async_trait]
impl OpenAiAuthTokenAuthenticator for SeatE2EAuthTokenAuthenticator {
    async fn authenticate(
        &self,
        raw_bearer_token: &str,
        access_token: Option<&str>,
    ) -> Result<OpenAiAuthTokenIdentity, OpenAiAuthTokenError> {
        let bearer_subject =
            match verify_app_session_token(&self.config, raw_bearer_token, self.now_unix_seconds) {
                Ok(subject) => subject,
                Err(error) => {
                    return Err(openai_auth_error(
                        StatusCode::UNAUTHORIZED,
                        "invalid_auth_token",
                        &format!("bearer token verification failed: {error}"),
                    ));
                }
            };
        if let Some(access) = access_token
            .map(str::trim)
            .filter(|value| !value.is_empty())
        {
            match verify_app_session_token(&self.config, access, self.now_unix_seconds) {
                Ok(access_subject) => {
                    if bearer_subject.tenant_id != access_subject.tenant_id
                        || bearer_subject.organization_id != access_subject.organization_id
                        || bearer_subject.user_id != access_subject.user_id
                    {
                        return Err(openai_auth_error(
                            StatusCode::UNAUTHORIZED,
                            "subject_mismatch",
                            "bearer and access token subjects do not match",
                        ));
                    }
                }
                Err(error) => {
                    return Err(openai_auth_error(
                        StatusCode::UNAUTHORIZED,
                        "invalid_auth_token",
                        &format!("access token verification failed: {error}"),
                    ));
                }
            }
        }
        let now_ms = Utc::now().timestamp_millis();
        let mut attribution = GatewayUsageAttribution::resolved(ORGANIZATION, ORGANIZATION, now_ms);
        attribution.billing_organization_name_snapshot = Some("Seat E2E Organization".to_owned());
        Ok(OpenAiAuthTokenIdentity {
            tenant_id: bearer_subject.tenant_id,
            organization_id: bearer_subject.organization_id,
            user_id: bearer_subject.user_id,
            usage_attribution: attribution,
        })
    }
}

fn auth_context() -> AuthenticatedApiKeyContext {
    AuthenticatedApiKeyContext {
        api_key_id: 0,
        api_key_name_snapshot: "seat-e2e-session".to_owned(),
        tenant_id: TENANT,
        organization_id: ORGANIZATION,
        user_id: OWNER,
        group_id: 0,
        group_code: DEFAULT_GROUP_CODE.to_owned(),
        pricing_plan_code: "standard".to_owned(),
    }
}

async fn send_chat_request(
    router: &Router,
    bearer: &str,
    access: &str,
) -> (StatusCode, String) {
    let builder = Request::builder()
        .method(Method::POST)
        .uri("/v1/chat/completions")
        .header("content-type", "application/json")
        .header("authorization", bearer)
        .header("Access-Token", access);
    let body = json!({
        "model": MODEL,
        "messages": [{"role": "user", "content": "ping"}],
        "max_tokens": 8,
        "stream": false,
    });
    let response = router
        .clone()
        .oneshot(builder.body(Body::from(body.to_string())).expect("request"))
        .await
        .expect("send chat request");
    let status = response.status();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("read response body");
    (status, String::from_utf8(bytes.to_vec()).expect("utf8 response"))
}

// ---------------------------------------------------------------------------
// Paid-callback facts: real order row -> settlement snapshot -> membership
// fulfil_paid_purchase (the same store method the payment notify path calls).
// ---------------------------------------------------------------------------

fn membership_team_term(
    value: &OrderTeamTermCapture,
) -> MembershipTeamTermCaptureRow {
    MembershipTeamTermCaptureRow {
        order_item_id: value.order_item_id.clone(),
        requested_at: value.requested_at.clone(),
        seat_unit_price_minor: value.seat_unit_price_minor,
        currency_code: value.currency_code.clone(),
        seat_floor: value.seat_floor,
        seat_ceiling: value.seat_ceiling,
        seat_credit_monthly_amount: value.seat_credit_monthly_amount,
        seat_credit_policy_version: value.seat_credit_policy_version.clone(),
        pricing_source: value.pricing_source.clone(),
    }
}

fn membership_seat_expansion_quote(
    value: &OrderSeatExpansionQuote,
) -> MembershipSeatExpansionQuoteRow {
    MembershipSeatExpansionQuoteRow {
        quote_id: value.quote_id.clone(),
        subscription_id: value.subscription_id.clone(),
        period_id: value.period_id.clone(),
        subscription_version: value.subscription_version,
        term_version: value.term_version,
        period_starts_at: value.period_starts_at.clone(),
        period_ends_at: value.period_ends_at.clone(),
        requested_at: value.requested_at.clone(),
        valid_until: value.valid_until.clone(),
        seat_unit_price_minor: value.seat_unit_price_minor,
        currency_code: value.currency_code.clone(),
        added_seats: value.added_seats,
        total_time_micros: value.total_time_micros,
        remaining_time_micros: value.remaining_time_micros,
        formula_version: value.formula_version.clone(),
        quoted_amount_minor: value.quoted_amount_minor,
    }
}

async fn fulfill_from_order_snapshot(
    membership: &PostgresCommerceMembershipStore,
    order_reader: &PostgresCommerceOrderStore,
    order_id: &str,
    paid_at: &str,
) -> Result<(), String> {
    let context = order_reader
        .load_order_payment_settlement_context(TENANT_STR, Some(ORGANIZATION_STR), order_id)
        .await
        .map_err(compact_debug)?
        .ok_or_else(|| format!("order {order_id} settlement context is missing"))?;
    let snapshot = context
        .membership_purchase
        .clone()
        .ok_or_else(|| format!("order {order_id} has no membership settlement snapshot"))?;
    let command = FulfillPaidMembershipPurchaseCommand {
        subject: AppMembershipSubject {
            tenant_id: TENANT,
            organization_id: ORGANIZATION,
            user_id: OWNER,
        },
        package_id: snapshot.package_id,
        order_id: order_id.to_owned(),
        membership_id: format!("membership-{order_id}"),
        order_no: snapshot.order_no.clone(),
        request_no: format!("request-{order_id}"),
        idempotency_key: format!("fulfillment-{order_id}"),
        paid_at: paid_at.to_owned(),
        action: snapshot.action.clone(),
        seats: snapshot.quantity,
        organization_subject_id: Some(ORGANIZATION_STR.to_owned()),
        paid_amount: snapshot.paid_amount,
        currency_code: snapshot.currency_code.clone(),
        team_term: snapshot.team_term.as_ref().map(membership_team_term),
        seat_expansion_quote: snapshot
            .seat_expansion_quote
            .as_ref()
            .map(membership_seat_expansion_quote),
    };
    let outcome = membership
        .fulfill_paid_purchase(command)
        .await
        .map_err(|error| format!("fulfil {order_id}: {error:?}"))?;
    if !outcome.accepted {
        return Err(format!("fulfil {order_id} was not accepted: {outcome:?}"));
    }
    Ok(())
}

/// Inserts the captured sandbox payment attempt for one paid order. This is the
/// payment-side fact a webhook would leave behind before order settlement.
async fn seed_captured_payment_attempt(
    pool: &PgPool,
    order_id: &str,
    amount_minor: i64,
) -> Result<(), String> {
    sqlx::query(
        r#"
        INSERT INTO commerce_payment_attempt
            (id, tenant_id, organization_id, owner_user_id, payment_intent_id, order_id,
             payment_method, provider_code, out_trade_no, amount, currency_code, status,
             provider_transaction_id, idempotency_key, created_at, updated_at, deleted_at)
        VALUES
            ($1, $2, $3, $4, $5, $6, 'wechat_pay', 'sandbox', $7, $8, 'CNY', 'succeeded',
             $9, $10, NOW(), NOW(), NULL)
        "#,
    )
    .bind(format!("attempt-{order_id}"))
    .bind(TENANT_STR)
    .bind(ORGANIZATION_STR)
    .bind(OWNER_STR)
    .bind(format!("intent-{order_id}"))
    .bind(order_id)
    .bind(format!("trade-{order_id}"))
    .bind(amount_minor)
    .bind(format!("provider-txn-{order_id}"))
    .bind(format!("attempt-key-{order_id}"))
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    Ok(())
}

async fn mark_order_paid(pool: &PgPool, order_id: &str, paid_at: &str) -> Result<(), String> {
    sqlx::query(
        "UPDATE commerce_order
            SET status = 'paid', payment_status = 'succeeded',
                paid_at = CAST($1 AS TIMESTAMPTZ), updated_at = NOW()
          WHERE tenant_id = $2 AND id = $3",
    )
    .bind(paid_at)
    .bind(TENANT_STR)
    .bind(order_id)
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    Ok(())
}

// ---------------------------------------------------------------------------
// The chain.
// ---------------------------------------------------------------------------

async fn run_chain(ctx: &TestSchema) -> Result<(), String> {
    let pool = &ctx.pool;
    let now = current_timestamp_string();
    // The order command validates RFC3339; the membership helpers accept their
    // own SQL timestamp text. Use RFC3339 for the order store input.
    let now_rfc3339 = Utc::now().format("%Y-%m-%dT%H:%M:%S%.6fZ").to_string();
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );

    seed_iam(pool, &now).await?;
    seed_membership_catalog(pool).await?;

    let (provider, provider_base_url) = start_mock_provider("seat").await;
    seed_routing_topology(pool, codec.clone(), &provider_base_url).await?;

    let membership = PostgresCommerceMembershipStore::new(pool.clone());
    let order_store = PostgresCommerceMembershipOrderStore::new(pool.clone());
    let order_reader = PostgresCommerceOrderStore::new(pool.clone());

    // ---- 1. Real paid team purchase order + real payment-callback fulfilment.
    let purchase_order_id = "seat-e2e-purchase";
    let purchase_expire_at = (Utc::now() + ChronoDuration::days(1))
        .format("%Y-%m-%dT%H:%M:%S%.6fZ")
        .to_string();
    let purchase_order = CreateMembershipOrderCommand::new(
        TENANT_STR,
        Some(ORGANIZATION_STR),
        OWNER_STR,
        PACKAGE_EXTERNAL_ID_STR,
        "purchase",
        "wechat_pay",
        "wechat_native",
        purchase_order_id,
        "seat-e2e-purchase-line",
        "NO-SEAT-E2E-PURCHASE",
        "OUT-SEAT-E2E-PURCHASE",
        &now_rfc3339,
        &purchase_expire_at,
        "seat-e2e-purchase-idem",
        None,
        None,
        None,
        None,
        8,
    )
    .map_err(compact_debug)?;
    let purchase = order_store
        .create_membership_order(purchase_order)
        .await
        .map_err(|error| format!("create purchase order: {error:?}"))?;
    assert_eq!(purchase.action, "purchase");
    assert_eq!(purchase.quantity, 8);
    assert!(
        purchase.amount.as_str().parse::<i64>().expect("purchase amount") > 0,
        "the real order must be priced from the team catalog"
    );

    let purchase_amount = purchase
        .amount
        .as_str()
        .parse::<i64>()
        .expect("purchase amount minor units");
    seed_captured_payment_attempt(pool, purchase_order_id, purchase_amount).await?;
    fulfill_from_order_snapshot(&membership, &order_reader, purchase_order_id, &now).await?;
    mark_order_paid(pool, purchase_order_id, &now).await?;

    let (subscription_id, subscription_status): (String, String) = sqlx::query_as(
        "SELECT id, status::text FROM membership_subscription
          WHERE tenant_id = $1 AND organization_id = $2
          ORDER BY created_at DESC, id DESC LIMIT 1",
    )
    .bind(TENANT_STR)
    .bind(ORGANIZATION_STR)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(subscription_status, "active");

    // ---- 2. Real paid add_seats order: order store freezes the remaining-term
    // quote, membership applies it (seats_purchased += 2) and issues the
    // expansion credit posting.
    let add_order_id = "seat-e2e-add-seats";
    let add_expire_at = (Utc::now() + ChronoDuration::hours(1))
        .format("%Y-%m-%dT%H:%M:%S%.6fZ")
        .to_string();
    let add_order = CreateMembershipOrderCommand::new(
        TENANT_STR,
        Some(ORGANIZATION_STR),
        OWNER_STR,
        PACKAGE_EXTERNAL_ID_STR,
        "add_seats",
        "wechat_pay",
        "wechat_native",
        add_order_id,
        "seat-e2e-add-seats-line",
        "NO-SEAT-E2E-ADD-SEATS",
        "OUT-SEAT-E2E-ADD-SEATS",
        &now_rfc3339,
        &add_expire_at,
        "seat-e2e-add-seats-idem",
        None,
        None,
        None,
        None,
        2,
    )
    .map_err(compact_debug)?;
    let add_seats = order_store
        .create_membership_order(add_order)
        .await
        .map_err(|error| format!("create add_seats order: {error:?}"))?;
    assert_eq!(add_seats.quantity, 2);
    // The paid callback arrives after the frozen quote's requestedAt; stamping
    // the payment with the earlier chain-start time would look like a payment
    // before the quote and membership would (correctly) reject it.
    let add_paid_at = Utc::now().format("%Y-%m-%dT%H:%M:%S%.6fZ").to_string();
    let add_amount = add_seats
        .amount
        .as_str()
        .parse::<i64>()
        .expect("add_seats amount minor units");
    seed_captured_payment_attempt(pool, add_order_id, add_amount).await?;
    fulfill_from_order_snapshot(&membership, &order_reader, add_order_id, &add_paid_at).await?;
    mark_order_paid(pool, add_order_id, &add_paid_at).await?;

    let seats_purchased: i64 = sqlx::query_scalar(
        "SELECT CAST(seats_purchased AS BIGINT) FROM membership_subscription WHERE id = $1",
    )
    .bind(&subscription_id)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(seats_purchased, 10, "purchase 8 + add_seats 2 seats");

    let cycles: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM membership_team_credit_cycle
          WHERE tenant_id = $1 AND subscription_id = $2",
    )
    .bind(TENANT_STR)
    .bind(&subscription_id)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(cycles, 1, "the paid purchase materialized one team credit cycle");

    // ---- 3. Post the team cycle credits through the REAL account lot port.
    let account_store = PostgresCommerceAccountStore::new(pool.clone());
    // Posting clock must be at/after the paid term's cycle materialization.
    let credits_at = current_timestamp_string();
    let issued = process_due_team_credit_postings(pool, &account_store, &credits_at, 10)
        .await
        .map_err(|error| format!("post team credits: {error:?}"))?;
    assert!(
        issued.postings_posted >= 1,
        "team credit posting must be issued: {issued:?}"
    );

    let lot_granted: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(granted_amount), 0) AS BIGINT) FROM acct_token_bank_lot
          WHERE tenant_id = $1 AND source_type = 'team_seat_credit'",
    )
    .bind(TENANT)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert!(lot_granted > 0, "team seat credit lot must be granted");

    // ---- 4. Membership LOGIN department policy, then the REAL CloudRouter
    // billing subject resolver (login trigger + seat admission).
    let policy = membership
        .create_team_seat_policy(CreateTeamSeatPolicyCommand {
            scope: sdkwork_membership_repository_sqlx::AppMembershipTeamScope {
                tenant_id: TENANT_STR.to_owned(),
                organization_id: ORGANIZATION_STR.to_owned(),
                user_id: OWNER_STR.to_owned(),
            },
            department_id: "dept-eng".to_owned(),
            allocation_type: "login".to_owned(),
            requested_at: now.clone(),
        })
        .await
        .map_err(|error| format!("create login policy: {error:?}"))?;
    assert_eq!(policy.allocation_type, "login");

    let budget_resolver = billing_subject_resolver_for_pool(pool.clone()).await;
    let resolved = budget_resolver
        .resolve(&auth_context())
        .await
        .map_err(|error| format!("resolve billing subject: {error:?}"))?;
    assert_eq!(resolved.kind, BillingOwnerKind::Organization);
    let admission = resolved
        .team_seat_admission
        .clone()
        .expect("organization subject must carry the membership seat admission");
    assert_eq!(admission.subscription_id, subscription_id);

    let (seat_assignment_id, seat_state): (String, String) = sqlx::query_as(
        "SELECT id, state::text FROM membership_seat_assignment
          WHERE tenant_id = $1 AND subscription_id = $2 AND user_id = $3
          ORDER BY assigned_at DESC, id DESC LIMIT 1",
    )
    .bind(TENANT_STR)
    .bind(&subscription_id)
    .bind(OWNER_STR)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(seat_state, "active");
    assert_eq!(
        admission.seat_assignment_id, seat_assignment_id,
        "the LOGIN trigger allocated the seat the admission resolver admitted"
    );

    let active_claim_sources: Vec<String> = sqlx::query_scalar(
        "SELECT source_type FROM membership_seat_source_claim
          WHERE tenant_id = $1 AND subscription_id = $2 AND user_id = $3 AND state = 'active'
          ORDER BY source_type",
    )
    .bind(TENANT_STR)
    .bind(&subscription_id)
    .bind(OWNER_STR)
    .fetch_all(pool)
    .await
    .map_err(compact_debug)?;
    assert!(
        active_claim_sources.iter().any(|value| value == "dept_login"),
        "the login policy must produce an active DEPT_LOGIN claim: {active_claim_sources:?}"
    );

    // ---- 5. Build the real pipeline: real catalog snapshot, real billing
    // store (team credits gate + hold + settle), real usage recorder.
    let loader = PostgresPricingCatalogLoader::with_credential_secret_codec(pool.clone(), codec.clone());
    let catalog_snapshot = loader
        .load_snapshot()
        .await
        .map_err(|error| format!("load pricing snapshot: {error}"))?;
    let managed_secrets = catalog_snapshot.managed_provider_secrets();
    let catalog = Arc::new(RefreshableSqlPricingCatalog::new(catalog_snapshot));
    let secret_resolver = Arc::new(RefreshableProviderSecretMapResolver::from_maps(
        BTreeMap::new(),
        managed_secrets,
    ));
    let dispatcher = Arc::new(
        InvocationHttpDispatcher::with_outbound_target_policy_and_response_max_bytes(
            OutboundTargetPolicy::Development,
            NonZeroUsize::new(1024 * 1024).expect("response limit"),
        ),
    );
    let hasher = Arc::new(
        HmacSha256ApiKeySecretHasher::new(API_KEY_PEPPER).expect("api key hasher"),
    );
    let account_store_arc = Arc::new(account_store.clone());
    let billing_store: Arc<dyn GatewayBillingStore + Send + Sync> = Arc::new(
        PostgresGatewayBillingStore::new(pool.clone(), account_store_arc, false),
    );
    let usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync> =
        Arc::new(PostgresGatewayUsageRecorder::new(pool.clone()));
    let authenticator: Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync> = Arc::new(
        SeatE2EAuthTokenAuthenticator {
            config: app_session_config().expect("app session config"),
            now_unix_seconds: TEST_NOW_UNIX_SECONDS,
        },
    );
    let pipeline_resolver = billing_subject_resolver_for_pool(pool.clone()).await;
    let options = InvocationRouterOptions {
        secret_resolver: Some(secret_resolver),
        usage_recorder: Some(usage_recorder),
        billing_store: Some(billing_store.clone()),
        billing_subject_resolver: Some(pipeline_resolver),
        auth_token_authenticator: Some(authenticator),
        ..InvocationRouterOptions::default()
    };
    let router = invocation_router_with_full_pipeline_and_provider_adapter_config(
        catalog,
        hasher,
        dispatcher,
        options,
    );

    let subject = trusted_request_subject(TENANT, ORGANIZATION, OWNER);
    let (bearer, access) = app_session_dual_token_headers(
        subject,
        SIGNED_TOKEN_ISSUED_AT,
        SIGNED_TOKEN_ISSUED_AT + 3600,
    )
    .map_err(|error| format!("sign session tokens: {error}"))?;

    let lot_remaining_before: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(remaining_amount), 0) AS BIGINT) FROM acct_token_bank_lot
          WHERE tenant_id = $1 AND source_type = 'team_seat_credit'",
    )
    .bind(TENANT)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;

    // ---- 6. One invocation through the whole pipeline; real HTTP mock upstream.
    let (status, body) = send_chat_request(&router, &bearer, &access).await;
    assert_eq!(
        StatusCode::OK,
        status,
        "first team request must be admitted; body: {body}"
    );
    assert!(
        body.contains("chatcmpl-e2e-seat"),
        "mock provider response must be relayed: {body}"
    );
    {
        let captured = provider.captured.lock().expect("captured lock");
        assert_eq!(1, captured.len(), "provider must be reached exactly once");
        assert_eq!(
            Some("Bearer sk-seat-e2e-account-secret"),
            captured[0].authorization.as_deref(),
            "provider must receive the resolved upstream credential"
        );
        assert_eq!(
            Some(MODEL),
            captured[0].body.get("model").and_then(Value::as_str),
            "provider must receive the routed model"
        );
    }

    // Usage attribution: billing organization + membership subscription/seat.
    let usage_row: (String, String, String, String, String, bool, i64, Option<i64>) =
        sqlx::query_as(
            r#"
            SELECT commerce_subscription_id,
                   usage_attribution_status,
                   seat_attribution_status,
                   usage_attribution_snapshot->'attribution'->>'membership_subscription_id',
                   usage_attribution_snapshot->'attribution'->>'membership_seat_assignment_id',
                   (customer_charge_amount > 0),
                   CAST(COALESCE(debit_points, 0) AS BIGINT),
                   billing_organization_id
            FROM ai_metering_usage
            WHERE tenant_id = $1 AND billing_organization_id = $2
            ORDER BY id DESC
            LIMIT 1
            "#,
        )
        .bind(TENANT)
        .bind(ORGANIZATION)
        .fetch_one(pool)
        .await
        .map_err(|error| format!("load attributed usage fact: {error:?}"))?;
    assert_eq!(usage_row.0, subscription_id, "usage carries the membership subscription");
    assert_eq!(usage_row.1, "resolved");
    assert_eq!(usage_row.2, "not_applicable", "IAM enterprise seat stays not applicable");
    assert_eq!(usage_row.3, subscription_id, "attribution snapshot subscription id");
    assert_eq!(usage_row.4, seat_assignment_id, "attribution snapshot seat assignment id");
    assert_eq!(usage_row.7, Some(ORGANIZATION), "billing organization attribution");
    assert!(usage_row.5, "the mock usage must have a positive customer charge");

    let lot_remaining_after: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(remaining_amount), 0) AS BIGINT) FROM acct_token_bank_lot
          WHERE tenant_id = $1 AND source_type = 'team_seat_credit'",
    )
    .bind(TENANT)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert!(
        lot_remaining_after < lot_remaining_before,
        "pipeline hold/settle must debit the team Token Bank lot: {lot_remaining_before} -> {lot_remaining_after}"
    );
    let ledger_debits: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(amount), 0) AS BIGINT) FROM acct_ledger_entry
          WHERE tenant_id = $1 AND organization_id = $2 AND direction = 'DEBIT'",
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert!(ledger_debits > 0, "the usage must reach the account ledger");

    // ---- 7. A paid top-up (different source) to prove the seat-shrink credit
    // cap only touches the unused team seat-credit lot.
    let topup = GrantTokenBankLotCommand::new(
        TENANT_STR,
        Some(ORGANIZATION_STR),
        "",
        ORGANIZATION_STR,
        CommerceMoney::new("7000").map_err(compact_debug)?,
        "paid_token_bank_topup",
        "topup:seat-e2e",
        "topup:seat-e2e:posting",
        None,
        "topup-tx-seat-e2e",
        "topup-req-seat-e2e",
        "topup-idem-seat-e2e",
    )
    .map_err(compact_debug)?
    .with_cap_eligible(true)
    .with_account_subject("ORGANIZATION", "GENERAL");
    let topup_hash = CommerceRequestHash::new(&sdkwork_utils_rust::sha256_hash(
        b"seat e2e paid topup request hash",
    ))
    .map_err(compact_debug)?;
    let topup_grant = account_store
        .grant_token_bank_lot(topup, topup_hash)
        .await
        .map_err(|error| format!("grant paid topup: {error:?}"))?;
    assert_eq!(topup_grant.lot.remaining_amount, "7000");

    // ---- 8. Seat shrink via the real order store + sandbox PSP partial refund.
    let subscription_version: i64 = sqlx::query_scalar(
        "SELECT version FROM membership_subscription WHERE id = $1",
    )
    .bind(&subscription_id)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    let refund_executor = Arc::new(StorePaymentRefundExecutorAdapter::postgres(pool.clone()));
    let shrink_store = PostgresCommerceMembershipOrderStore::with_partial_refund_executor(
        pool.clone(),
        refund_executor,
    );
    let shrink_at = Utc::now().format("%Y-%m-%dT%H:%M:%S%.6fZ").to_string();
    let shrink_command = || {
        CreateMembershipSeatShrinkRequestCommand::new(
            TENANT_STR,
            Some(ORGANIZATION_STR),
            OWNER_STR,
            &subscription_id,
            subscription_version,
            6,
            "seat-shrink-e2e-1",
            &shrink_at,
        )
        .map_err(compact_debug)
    };
    let shrink = shrink_store
        .create_membership_seat_shrink_request(shrink_command()?)
        .await
        .map_err(|error| format!("create seat shrink: {error:?}"))?;
    assert_eq!(shrink.target_seats, 6);
    assert_eq!(shrink.previous_seats, 10);
    assert!(shrink.membership_shrink_id.is_some(), "membership receipt must exist");
    assert_eq!(
        shrink.status, "refunded",
        "sandbox PSP partial refund must complete: status={} refund_status={:?}",
        shrink.status, shrink.refund_status
    );
    assert_eq!(shrink.refund_status.as_deref(), Some("completed"));
    let quote = shrink
        .refund_quote
        .as_ref()
        .expect("the order store must freeze a partial-refund quote");
    assert!(
        quote.quoted_refund_minor > 0,
        "seat shrink must quote a positive partial refund"
    );

    let shrink_tables_before: (i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT COUNT(*) FROM commerce_refund),
                (SELECT COUNT(*) FROM commerce_order_refund_request),
                (SELECT COUNT(*) FROM commerce_membership_seat_refund_obligation)",
    )
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert!(shrink_tables_before.0 >= 1, "the sandbox PSP must have a refund row");
    let sandbox_refunds_succeeded: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM commerce_refund WHERE tenant_id = $1 AND status = 'succeeded'",
    )
    .bind(TENANT_STR)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert!(
        sandbox_refunds_succeeded >= 1,
        "the real sandbox provider refund adapter must report a succeeded refund"
    );

    // Idempotent retry: same key, same frozen quote and no second PSP refund.
    let replay = shrink_store
        .create_membership_seat_shrink_request(shrink_command()?)
        .await
        .map_err(|error| format!("replay seat shrink: {error:?}"))?;
    assert!(replay.replayed, "same idempotency key must replay the shrink");
    assert_eq!(replay.request_id, shrink.request_id);
    assert_eq!(replay.refund_quote, shrink.refund_quote);
    let shrink_tables_after: (i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT COUNT(*) FROM commerce_refund),
                (SELECT COUNT(*) FROM commerce_order_refund_request),
                (SELECT COUNT(*) FROM commerce_membership_seat_refund_obligation)",
    )
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(
        shrink_tables_before, shrink_tables_after,
        "retrying the shrink must not create another refund/obligation/PSP call"
    );

    // The membership credit cap posting is applied by the real posting worker +
    // real account cap port: only the team seat-credit lot is capped.
    let capped = process_due_team_credit_postings(pool, &account_store, &shrink_at, 10)
        .await
        .map_err(|error| format!("apply team credit cap: {error:?}"))?;
    assert_eq!(capped.credit_caps_posted, 1, "one seat-shrink credit cap posting");

    let cap_target: i64 = sqlx::query_scalar(
        "SELECT CAST(target_remaining_amount AS BIGINT)
           FROM membership_team_credit_cap_posting
          WHERE tenant_id = $1 AND subscription_id = $2",
    )
    .bind(TENANT_STR)
    .bind(&subscription_id)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    let lot_remaining_after_cap: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(remaining_amount), 0) AS BIGINT) FROM acct_token_bank_lot
          WHERE tenant_id = $1 AND source_type = 'team_seat_credit'",
    )
    .bind(TENANT)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(
        lot_remaining_after_cap, cap_target,
        "the unused team seat-credit lot is capped to the membership target"
    );
    assert!(
        cap_target < lot_remaining_before,
        "the cap target must be below the original grant"
    );

    let (topup_granted, topup_remaining): (i64, i64) = sqlx::query_as(
        "SELECT CAST(granted_amount AS BIGINT), CAST(remaining_amount AS BIGINT)
           FROM acct_token_bank_lot
          WHERE tenant_id = $1 AND source_type = 'paid_token_bank_topup'
          ORDER BY id LIMIT 1",
    )
    .bind(TENANT)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(
        (topup_granted, topup_remaining),
        (7_000, 7_000),
        "a paid top-up lot is a different source and must stay untouched by the seat cap"
    );

    let seats_after_shrink: i64 = sqlx::query_scalar(
        "SELECT CAST(seats_purchased AS BIGINT) FROM membership_subscription WHERE id = $1",
    )
    .bind(&subscription_id)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(seats_after_shrink, 6, "membership owns the shrunk seat pool");

    // ---- 9. Zero usable Credits for the organization: the next team request
    // must be rejected BEFORE route planning / pricing / hold / dispatch, with
    // no new usage fact and no new account ledger entry.
    sqlx::query(
        "UPDATE acct_token_bank_lot
            SET remaining_amount = 0, reserved_amount = 0
          WHERE tenant_id = $1
            AND account_id = (SELECT id FROM acct_account
                               WHERE tenant_id = $1 AND organization_id = $2
                                 AND owner_type = 'ORGANIZATION'
                                 AND asset_code = 'token_bank'
                                 AND account_purpose = 'GENERAL')",
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .execute(pool)
    .await
    .map_err(compact_debug)?;
    sqlx::query(
        "UPDATE acct_account
            SET available_amount = 0, frozen_amount = 0, pending_amount = 0
          WHERE tenant_id = $1 AND organization_id = $2
            AND owner_type = 'ORGANIZATION' AND asset_code = 'token_bank'
            AND account_purpose = 'GENERAL'",
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .execute(pool)
    .await
    .map_err(compact_debug)?;

    let usage_before_denial: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM ai_metering_usage WHERE tenant_id = $1")
            .bind(TENANT)
            .fetch_one(pool)
            .await
            .map_err(compact_debug)?;
    let ledger_before_denial: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM acct_ledger_entry WHERE tenant_id = $1 AND organization_id = $2",
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    let provider_calls_before_denial = provider.captured.lock().expect("captured lock").len();

    let (denied_status, denied_body) = send_chat_request(&router, &bearer, &access).await;
    assert_eq!(
        StatusCode::FORBIDDEN,
        denied_status,
        "zero-Credits team request must be rejected: {denied_body}"
    );
    assert!(
        denied_body.contains("team_credits_required"),
        "denial must be the team Credits gate: {denied_body}"
    );
    assert_eq!(
        provider_calls_before_denial,
        provider.captured.lock().expect("captured lock").len(),
        "the rejected request must not reach the provider"
    );
    let usage_after_denial: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM ai_metering_usage WHERE tenant_id = $1")
            .bind(TENANT)
            .fetch_one(pool)
            .await
            .map_err(compact_debug)?;
    assert_eq!(
        usage_before_denial, usage_after_denial,
        "the rejected request must not record usage"
    );
    let ledger_after_denial: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM acct_ledger_entry WHERE tenant_id = $1 AND organization_id = $2",
    )
    .bind(TENANT)
    .bind(ORGANIZATION)
    .fetch_one(pool)
    .await
    .map_err(compact_debug)?;
    assert_eq!(
        ledger_before_denial, ledger_after_denial,
        "the rejected request must not append a ledger entry"
    );

    Ok(())
}

#[tokio::test]
async fn seat_cross_service_live_e2e() {
    let Some(ctx) = TestSchema::create("seat_xsvc_e2e").await else {
        eprintln!(
            "skipping seat cross-service live e2e: SDKWORK_DATABASE_TEST_POSTGRES_URL is not set"
        );
        return;
    };
    let outcome = std::panic::AssertUnwindSafe(run_chain(&ctx))
        .catch_unwind()
        .await;
    ctx.cleanup().await;
    match outcome {
        Ok(Ok(())) => {}
        Ok(Err(message)) => panic!("seat cross-service live e2e failed: {message}"),
        Err(panic) => std::panic::resume_unwind(panic),
    }
}

/// String-plane IAM organizations (`iamorg-<uuid>`) must survive the gateway
/// numeric-scope bridge: seat admission and the membership LOGIN-trigger raw
/// organization lookup both have to match a membership team row whose
/// organization columns carry the raw IAM subject.
#[tokio::test]
async fn string_plane_organization_seat_admission_is_admitted() {
    let Some(ctx) = TestSchema::create("seat_raworg_e2e").await else {
        eprintln!(
            "skipping string-plane seat admission e2e: SDKWORK_DATABASE_TEST_POSTGRES_URL is not set"
        );
        return;
    };
    let outcome = std::panic::AssertUnwindSafe(run_string_plane_seat_admission(&ctx))
        .catch_unwind()
        .await;
    ctx.cleanup().await;
    match outcome {
        Ok(Ok(())) => {}
        Ok(Err(message)) => panic!("string-plane seat admission e2e failed: {message}"),
        Err(panic) => std::panic::resume_unwind(panic),
    }
}

async fn run_string_plane_seat_admission(ctx: &TestSchema) -> Result<(), String> {
    let now = Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.6fZ")
        .to_string();
    seed_iam(&ctx.pool, &now).await?;

    let raw_organization = "iamorg-930003-seat-e2e";
    let numeric_scope = sdkwork_utils_rust::organization_scope_id(Some(raw_organization))
        .and_then(|value| i64::try_from(value).ok())
        .ok_or_else(|| "raw organization scope projection failed".to_owned())?;

    sqlx::query(
        "INSERT INTO iam_organization
         (id, tenant_id, code, name, organization_kind, tenant_boundary_kind,
             data_boundary_kind, verification_status, path, status, created_at, updated_at)
         VALUES ($1, $2, 'seat-e2e-raw-org', 'Seat E2E Raw Org', 'enterprise',
                 'single_tenant', 'organization', 'verified', '/', 'active', NOW(), NOW())",
    )
    .bind(raw_organization)
    .bind(TENANT_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        "INSERT INTO iam_organization_membership
            (id, tenant_id, organization_id, user_id, membership_kind, display_name,
             is_primary, status, joined_at, created_at, updated_at)
         VALUES ('m-raw-owner', $1, $2, $3, 'owner', 'Raw Org Owner', 1, 'active',
                 NOW(), NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(raw_organization)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    // The authoritative IAM membership row above is the only membership
    // source; the membership seat/subscription rows below carry the raw IAM
    // organization id.
    sqlx::query(
        "INSERT INTO membership_subscription
            (id, uuid, tenant_id, organization_id, subscription_no, subject_type,
             subject_id, owner_user_id, plan_id, status, starts_at, expires_at,
             seats_purchased, seats_used, organization_binding_status, created_at, updated_at)
         VALUES ('sub-raw-seat', 'uuid-sub-raw-seat', $1, $2, 'SUB-RAW-SEAT',
                 'organization', $2, $3, 'plan-team', 'active',
                 NOW() - INTERVAL '1 day', NOW() + INTERVAL '30 days',
                 5, 1, 'bound', NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(raw_organization)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        "INSERT INTO membership_seat_assignment
            (id, uuid, tenant_id, organization_id, subscription_id, seat_no,
             user_id, membership_id, state, assigned_by_user_id, assigned_at,
             created_at, updated_at)
         VALUES ('seat-raw-1', 'uuid-seat-raw-1', $1, $2, 'sub-raw-seat', 1,
                 $3, 'm-raw-owner', 'active', $3, NOW(), NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(raw_organization)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    let resolved_raw =
        sdkwork_membership_repository_sqlx::resolve_team_organization_subject_by_scope(
            &ctx.pool,
            TENANT,
            numeric_scope,
        )
        .await
        .map_err(compact_debug)?;
    if resolved_raw.as_deref() != Some(raw_organization) {
        return Err(format!(
            "numeric organization scope must resolve back to the raw IAM subject, got {resolved_raw:?}"
        ));
    }

    use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::team_seat_admission::PostgresTeamSeatAdmissionResolver;
    use sdkwork_cloudrouter_router_service::ports::{
        TeamSeatAdmissionError, TeamSeatAdmissionRequest, TeamSeatAdmissionResolver,
    };

    let resolver = PostgresTeamSeatAdmissionResolver::new(ctx.pool.clone());
    let admission = resolver
        .admit(&TeamSeatAdmissionRequest {
            tenant_id: TENANT,
            organization_id: numeric_scope,
            user_id: OWNER,
        })
        .await
        .map_err(compact_debug)?;
    if admission.subscription_id != "sub-raw-seat" || admission.seat_assignment_id != "seat-raw-1"
    {
        return Err(format!(
            "string-plane seat admission returned the wrong seat: {admission:?}"
        ));
    }

    // Give the same member an active IAM membership in another organization.
    // Admission must still not reuse the raw-organization seat for that scope;
    // it must fail as "no active seat here".
    let other_organization = "iamorg-930003-seat-e2e-other";
    let other_scope = sdkwork_utils_rust::organization_scope_id(Some(other_organization))
        .and_then(|value| i64::try_from(value).ok())
        .ok_or_else(|| "other raw organization scope projection failed".to_owned())?;
    if other_scope == numeric_scope {
        return Err("test organizations must map to distinct numeric scopes".to_owned());
    }
    sqlx::query(
        "INSERT INTO iam_organization_membership
            (id, tenant_id, organization_id, user_id, membership_kind, display_name,
             is_primary, status, joined_at, created_at, updated_at)
         VALUES ('m-raw-other', $1, $2, $3, 'member', 'Raw Org Other Member', 0, 'active',
                 NOW(), NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(other_organization)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    match resolver
        .admit(&TeamSeatAdmissionRequest {
            tenant_id: TENANT,
            organization_id: other_scope,
            user_id: OWNER,
        })
        .await
    {
        Err(TeamSeatAdmissionError::SeatNotAssigned) => {}
        other => {
            return Err(format!(
                "another organization scope must not admit the raw-organization seat, got {other:?}"
            ));
        }
    }

    Ok(())
}

/// An active IAM organization membership must resolve team billing directly
/// from `iam_organization_membership` (the production root cause was a retired
/// empty projection that made every organization login fail with
/// `billing_subject_membership_required`).
#[tokio::test]
async fn active_iam_membership_resolves_team_billing() {
    let Some(ctx) = TestSchema::create("seat_iamdirect_e2e").await else {
        eprintln!(
            "skipping authoritative IAM membership e2e: SDKWORK_DATABASE_TEST_POSTGRES_URL is not set"
        );
        return;
    };
    let outcome =
        std::panic::AssertUnwindSafe(run_active_iam_membership(&ctx))
            .catch_unwind()
            .await;
    ctx.cleanup().await;
    match outcome {
        Ok(Ok(())) => {}
        Ok(Err(message)) => panic!("authoritative IAM membership e2e failed: {message}"),
        Err(panic) => std::panic::resume_unwind(panic),
    }
}

async fn run_active_iam_membership(ctx: &TestSchema) -> Result<(), String> {
    let raw_organization = "iamorg-500e6f87-aca2-4731-b4e3-087f9ecb0249";
    let numeric_scope = sdkwork_utils_rust::organization_scope_id(Some(raw_organization))
        .and_then(|value| i64::try_from(value).ok())
        .ok_or_else(|| "raw organization scope projection failed".to_owned())?;

    sqlx::query(
        "INSERT INTO iam_organization
            (id, tenant_id, code, name, organization_kind, tenant_boundary_kind,
             data_boundary_kind, verification_status, path, status, created_at, updated_at)
         VALUES ($1, $2, 'seat-e2e-direct-org', 'SDKWORK Direct Org', 'enterprise',
                 'single_tenant', 'organization', 'verified', '/', 'active', NOW(), NOW())",
    )
    .bind(raw_organization)
    .bind(TENANT_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    sqlx::query(
        "INSERT INTO iam_organization_membership
            (id, tenant_id, organization_id, user_id, membership_kind, display_name,
             is_primary, status, joined_at, created_at, updated_at)
         VALUES ('m-direct-active', $1, $2, $3, 'owner', 'Direct Owner', 1, 'active',
                 NOW(), NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(raw_organization)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    let resolver = PostgresBillingSubjectResolver::new(ctx.pool.clone());
    let mut context = auth_context();
    context.organization_id = numeric_scope;
    let resolved = resolver
        .resolve(&context)
        .await
        .map_err(|error| format!("resolve active IAM membership: {error:?}"))?;
    if resolved.kind != BillingOwnerKind::Organization
        || resolved.organization_id != numeric_scope
        || resolved.organization_name_snapshot.as_deref() != Some("SDKWORK Direct Org")
    {
        return Err(format!(
            "active raw IAM membership must resolve the organization billing subject, got {resolved:?}"
        ));
    }
    Ok(())
}

/// A removed IAM member must fail closed as `MembershipRequired`, including a
/// soft-deleted row whose status text still says active.
#[tokio::test]
async fn inactive_iam_membership_fails_closed() {
    let Some(ctx) = TestSchema::create("seat_iamremoved_e2e").await else {
        eprintln!(
            "skipping inactive IAM membership e2e: SDKWORK_DATABASE_TEST_POSTGRES_URL is not set"
        );
        return;
    };
    let outcome = std::panic::AssertUnwindSafe(run_inactive_iam_membership(&ctx))
        .catch_unwind()
        .await;
    ctx.cleanup().await;
    match outcome {
        Ok(Ok(())) => {}
        Ok(Err(message)) => panic!("inactive IAM membership e2e failed: {message}"),
        Err(panic) => std::panic::resume_unwind(panic),
    }
}

async fn run_inactive_iam_membership(ctx: &TestSchema) -> Result<(), String> {
    sqlx::query(
        "INSERT INTO iam_organization_membership
            (id, tenant_id, organization_id, user_id, membership_kind, display_name,
             is_primary, status, joined_at, left_at, created_at, updated_at)
         VALUES ('m-removed', $1, $2, $3, 'member', 'Removed Member', 0, 'left',
                 NOW(), NOW(), NOW(), NOW())",
    )
    .bind(TENANT_STR)
    .bind(ORGANIZATION_STR)
    .bind(OWNER_STR)
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;

    let resolver = PostgresBillingSubjectResolver::new(ctx.pool.clone());
    let mut context = auth_context();
    context.organization_id = ORGANIZATION;
    match resolver.resolve(&context).await {
        Err(sdkwork_cloudrouter_router_service::ports::BillingSubjectError::MembershipRequired {
            organization_id,
        }) if organization_id == ORGANIZATION => {}
        other => {
            return Err(format!(
                "removed IAM membership must fail closed, got {other:?}"
            ));
        }
    }

    sqlx::query(
        "UPDATE iam_organization_membership
            SET status = 'active', is_deleted = 1, left_at = NULL
          WHERE id = 'm-removed'",
    )
    .execute(&ctx.pool)
    .await
    .map_err(compact_debug)?;
    match resolver.resolve(&context).await {
        Err(sdkwork_cloudrouter_router_service::ports::BillingSubjectError::MembershipRequired {
            organization_id,
        }) if organization_id == ORGANIZATION => Ok(()),
        other => Err(format!(
            "soft-deleted active IAM membership must fail closed, got {other:?}"
        )),
    }
}
