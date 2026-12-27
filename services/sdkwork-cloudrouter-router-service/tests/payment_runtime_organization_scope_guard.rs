//! Source-level guards for payment ownership scope (`PAYMENT_SCOPE_SPEC.md` v1.1).
//!
//! Payment runtime reads, writes, lookups, idempotency, workers, and replays
//! MUST bind the exact non-null `(tenant_id, organization_id)` owner partition.
//! Missing scopes must fail closed, never normalize to the tenant-global
//! sentinel `"0"` and never widen across organizations with an `OR`/`IN`
//! predicate.

const PAYMENT_INTENT_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/payment_intent_runtime_store.rs");
const PAYMENT_RECONCILIATION_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/payment_reconciliation_runtime_store.rs");
const PAYMENT_INTENT_RUNTIME: &str = include_str!("../src/application/payment_intent_runtime.rs");
const PAYMENT_REFUND_RUNTIME: &str = include_str!("../src/application/payment_refund_runtime.rs");
const PAYMENT_RECONCILIATION_RUNTIME: &str =
    include_str!("../src/application/payment_reconciliation_runtime.rs");
const PAYMENT_RECONCILIATION_WORKER: &str =
    include_str!("../src/application/payment_reconciliation_worker.rs");
const ADMIN_TRANSACTION_CENTER_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_transaction_center_store.rs");
const ADMIN_FINANCE_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_finance_store.rs");
const PAYMENT_PROVIDER_ROUTE_RESOLVER: &str =
    include_str!("../src/infrastructure/sql/postgres/payment_provider_route_resolver.rs");

fn assert_absent(source_name: &str, source: &str, forbidden: &[&str]) {
    for pattern in forbidden {
        assert!(
            !source.contains(pattern),
            "{source_name} must not contain forbidden payment ownership pattern `{pattern}`"
        );
    }
}

#[test]
fn payment_runtime_store_never_normalizes_or_wildcards_organization_scope() {
    for (name, source) in [
        ("payment_intent_runtime_store", PAYMENT_INTENT_STORE),
        (
            "payment_reconciliation_runtime_store",
            PAYMENT_RECONCILIATION_STORE,
        ),
    ] {
        assert_absent(
            name,
            source,
            &[
                "organization_id_cell",
                ".or(Some(\"0\"))",
                "organization_id.as_deref()",
                "organization_id.as_ref()",
                "OR organization_id = '0'",
                "OR organization_id = 0",
                "organization_id IN (",
                "optional_string_cell(row, \"organization_id\")",
            ],
        );
    }
}

#[test]
fn payment_runtime_sql_binds_exact_tenant_and_organization_predicates() {
    for (name, source, minimum_org_predicates) in [
        ("payment_intent_runtime_store", PAYMENT_INTENT_STORE, 15),
        (
            "payment_reconciliation_runtime_store",
            PAYMENT_RECONCILIATION_STORE,
            7,
        ),
    ] {
        let organization_predicates = source.matches("organization_id = $").count();
        assert!(
            organization_predicates >= minimum_org_predicates,
            "{name} must bind organization_id equality on every read/write join (found {organization_predicates}, expected at least {minimum_org_predicates})"
        );
    }
    for expected in [
        "WHERE tenant_id = $1 AND organization_id = $2 AND idempotency_key = $3",
        "WHERE tenant_id = $1 AND organization_id = $2 AND id = $3",
        "AND tenant_id = $7 AND organization_id = $8",
        "WHERE id = $3 AND tenant_id = $4 AND organization_id = $5",
    ] {
        let compact = PAYMENT_INTENT_STORE.split_whitespace().collect::<Vec<_>>().join(" ");
        assert!(
            compact.contains(expected),
            "payment_intent_runtime_store SQL must contain `{expected}`"
        );
    }
    for expected in [
        "WHERE tenant_id = $1 AND organization_id = $2 AND statement_id = $3",
        "WHERE tenant_id = $1 AND organization_id = $2 AND supplier_code = $3",
        "AND tenant_id = $8 AND organization_id = $9",
    ] {
        let compact = PAYMENT_RECONCILIATION_STORE
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        assert!(
            compact.contains(expected),
            "payment_reconciliation_runtime_store SQL must contain `{expected}`"
        );
    }
}

#[test]
fn payment_runtime_records_and_commands_require_concrete_organization_scope() {
    assert_absent(
        "payment_intent_runtime",
        PAYMENT_INTENT_RUNTIME,
        &["organization_id: Option<String>", "organization_id: None"],
    );
    assert_absent(
        "payment_refund_runtime",
        PAYMENT_REFUND_RUNTIME,
        &["organization_id: Option<String>", "organization_id: None"],
    );
    assert_absent(
        "payment_reconciliation_runtime",
        PAYMENT_RECONCILIATION_RUNTIME,
        &["organization_id: Option<String>", "organization_id: None"],
    );
    assert_absent(
        "payment_reconciliation_worker",
        PAYMENT_RECONCILIATION_WORKER,
        &["fn organization_scope(organization_id: i64) -> Option<String>"],
    );
}

#[test]
fn admin_payment_reads_bind_exact_owner_scope_without_tenant_global_widening() {
    for (name, source) in [
        ("admin_transaction_center_store", ADMIN_TRANSACTION_CENTER_STORE),
        ("admin_finance_store", ADMIN_FINANCE_STORE),
    ] {
        assert_absent(
            name,
            source,
            &[
                "tenant_id IN (",
                "organization_id IN (",
                "OR organization_id = '0'",
                "OR organization_id = 0",
            ],
        );
    }
    assert!(
        ADMIN_FINANCE_STORE.contains("r.organization_id = CAST(e.organization_id AS TEXT)"),
        "admin finance refund join must bind the exact organization scope"
    );
    assert!(
        ADMIN_TRANSACTION_CENTER_STORE
            .matches("organization_id = CAST($2 AS TEXT)")
            .count()
            >= 4,
        "transaction center provider/account reads and writes must bind the exact organization scope"
    );
}

#[test]
fn database_payment_route_resolver_is_preferred_over_static_registry() {
    let secret_map_position = PAYMENT_PROVIDER_ROUTE_RESOLVER
        .find("ProviderSecretMapConfig::from_env_or_runtime_toml")
        .expect("postgres route resolver must load the runtime provider secret map");
    let registry_position = PAYMENT_PROVIDER_ROUTE_RESOLVER
        .find("supported_supplier_codes()")
        .expect("postgres route resolver must retain the sandbox registry fallback check");
    assert!(
        secret_map_position < registry_position,
        "the organization-aware Postgres resolver must be selected before consulting a static registry"
    );
    assert_eq!(
        PAYMENT_PROVIDER_ROUTE_RESOLVER
            .matches("PostgresPaymentProviderRouteResolver::new(")
            .count(),
        1,
        "the configured secret map path must construct the Postgres route resolver"
    );
}

#[test]
fn payment_runtime_routes_through_owner_scoped_database_resolver() {
    const ROUTES: &str =
        include_str!("../../../crates/sdkwork-routes-cloudrouter-app-api/src/routes.rs");
    assert!(
        ROUTES.contains("payment_provider_route_resolver_for_postgres"),
        "app-api must construct the organization-aware Postgres payment route resolver"
    );
    assert!(
        ROUTES.contains("payment_aggregate_router_with_runtime_store_and_route_resolver"),
        "app-api must mount the payment aggregate router with the route resolver"
    );
    assert!(
        !ROUTES.contains("bootstrap_postgres_payment_provider_registry")
            && !ROUTES.contains("bootstrap_payment_provider_registry"),
        "app-api must not bootstrap a platform-subject-only payment provider registry"
    );
    assert!(
        PAYMENT_INTENT_RUNTIME.contains("with_route_resolver")
            && PAYMENT_INTENT_RUNTIME.contains("resolve_persisted_adapter"),
        "payment intent runtime must resolve create and persisted operations through the route resolver"
    );
    assert!(
        PAYMENT_REFUND_RUNTIME.contains("with_route_resolver")
            && PAYMENT_REFUND_RUNTIME.contains("resolve_persisted_adapter"),
        "payment refund runtime must resolve operations through the persisted route decision"
    );
    let compact_store = PAYMENT_INTENT_STORE
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    assert!(
        compact_store.contains(
            "FROM commerce_payment_route_decision WHERE tenant_id = $1 AND organization_id = $2 AND payment_intent_id = $3"
        ),
        "route decision lookup must bind exact tenant and organization scope"
    );
}
