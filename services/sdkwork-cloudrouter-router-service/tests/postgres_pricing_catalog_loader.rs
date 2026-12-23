use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresPricingCatalogLoader;
use sdkwork_cloudrouter_router_service::infrastructure::sql::PricingCatalogSql;
use sqlx::postgres::PgPoolOptions;

const POSTGRES_TEST_DATABASE_URL: &str = "SDKWORK_DATABASE_URL";

/// Every low-frequency catalog table whose write must move the full
/// `load_routing_config_version` fingerprint. Keeping the test list and the
/// production SQL in lockstep catches a newly loaded routing table that is not
/// yet observed by the refresh probe.
const ROUTING_FINGERPRINT_TABLES: &[&str] = &[
    "iam_gateway_api_key",
    "iam_gateway_api_key_account_group",
    "ai_model_vendor",
    "ai_model",
    "ai_model_mapping_rule",
    "ai_model_mapping_rule_binding",
    "pricing_price_book",
    "pricing_rate",
    "pricing_default_region",
    "cloudrouter_pricing_plan",
    "cloudrouter_pricing_rule",
    "ai_resource",
    "ai_resource_group",
    "ai_resource_group_item",
    "ai_upstream_supplier",
    "ai_upstream_supplier_auth_method",
    "ai_upstream_supplier_endpoint",
    "ai_upstream_account",
    "ai_upstream_account_credential",
    "ai_upstream_account_group_member",
    "ai_resource_binding",
    "ai_upstream_account_group",
    "ai_model_access_policy",
    "ai_user_account_group_route",
    "cloudrouter_group_resource_price",
    "cloudrouter_account_rate_card",
    "ai_model_video_profile",
    "ai_model_api_endpoint",
];

#[tokio::test]
async fn postgres_loader_can_be_constructed_without_connecting_for_server_deployments() {
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect_lazy("postgres://sdkwork_ai_dev:sdkworkdev123@localhost:5432/sdkwork_ai_dev")
        .unwrap();

    let _loader = PostgresPricingCatalogLoader::new(pool);
}

#[tokio::test]
async fn postgres_loader_reads_routing_config_version_fingerprint() {
    let database_url = match std::env::var(POSTGRES_TEST_DATABASE_URL) {
        Ok(value) if !value.trim().is_empty() => value,
        _ => {
            eprintln!(
                "skipping Postgres pricing catalog loader test; set {POSTGRES_TEST_DATABASE_URL} to run it"
            );
            return;
        }
    };
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect(&database_url)
        .await
        .unwrap();
    sqlx::query(
        r#"
        CREATE TEMP TABLE ai_config_version (
            tenant_id BIGINT NOT NULL,
            organization_id BIGINT NOT NULL,
            config_scope VARCHAR(64) NOT NULL,
            config_version BIGINT NOT NULL DEFAULT 0,
            status INTEGER NOT NULL DEFAULT 1,
            deleted_at TIMESTAMPTZ
        ) ON COMMIT PRESERVE ROWS
        "#,
    )
    .execute(&pool)
    .await
    .unwrap();
    // `load_routing_config_version` fingerprints every low-frequency catalog
    // table with a `MAX(updated_at)` probe, so each one must exist even when it
    // is empty. This suite used to rely on a neighbouring suite having created
    // them in the shared database; once the live-database lane ran suites in
    // isolation it failed with `relation "ai_model_vendor" does not exist`. The
    // temp tables carry only the columns the fingerprint reads.
    for table in ROUTING_FINGERPRINT_TABLES {
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "CREATE TEMP TABLE {table} (updated_at TIMESTAMPTZ, deleted_at TIMESTAMPTZ) ON COMMIT PRESERVE ROWS"
        )))
        .execute(&pool)
        .await
        .unwrap();
    }
    sqlx::query(
        r#"
        INSERT INTO ai_config_version
            (tenant_id, organization_id, config_scope, config_version, status)
        VALUES
            (10, 20, 'routing', 4, 1),
            (10, 21, 'routing', 5, 1)
        "#,
    )
    .execute(&pool)
    .await
    .unwrap();

    let loader = PostgresPricingCatalogLoader::new(pool.clone());
    let version = loader.load_routing_config_version().await.unwrap();
    // The routing config version is an md5 fingerprint over the catalog
    // low-frequency tables, not a summed counter; only its shape is asserted.
    assert_eq!(32, version.len());
    assert!(version.chars().all(|ch| ch.is_ascii_hexdigit()));

    // A credential save (the incident) must move the fingerprint even though
    // no pricing table and no config-version row changed. `CURRENT_TIMESTAMP`
    // is per statement here, so each table's fresh row is visible as a newer
    // MAX(updated_at) than the empty baseline.
    for table in ROUTING_FINGERPRINT_TABLES {
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "INSERT INTO {table} (updated_at, deleted_at) VALUES (CURRENT_TIMESTAMP, NULL)"
        )))
        .execute(&pool)
        .await
        .unwrap();
        let after_write = loader.load_routing_config_version().await.unwrap();
        assert_ne!(
            version, after_write,
            "a write to {table} must move the routing-config fingerprint"
        );
        sqlx::query(sqlx::AssertSqlSafe(format!("DELETE FROM {table}")))
            .execute(&pool)
            .await
            .unwrap();
        assert_eq!(
            version,
            loader.load_routing_config_version().await.unwrap(),
            "removing the test row from {table} must restore the baseline"
        );
    }

    // The explicit config-version counter is the other half of the probe. It
    // must also move the fingerprint so writes that bump it are not missed.
    sqlx::query(
        "UPDATE ai_config_version SET config_version = config_version + 1 WHERE tenant_id = 10",
    )
    .execute(&pool)
    .await
    .unwrap();
    assert_ne!(
        version,
        loader.load_routing_config_version().await.unwrap(),
        "updating ai_config_version must move the routing-config fingerprint"
    );
    pool.close().await;
}

#[tokio::test]
async fn postgres_executes_the_authoritative_upstream_account_route_query() {
    let database_url = match std::env::var(POSTGRES_TEST_DATABASE_URL) {
        Ok(value) if !value.trim().is_empty() => value,
        _ => {
            eprintln!(
                "skipping Postgres pricing catalog snapshot test; set {POSTGRES_TEST_DATABASE_URL} to run it"
            );
            return;
        }
    };
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect(&database_url)
        .await
        .unwrap();
    sqlx::query("SET search_path TO pg_temp")
        .execute(&pool)
        .await
        .unwrap();

    for statement in [
        r#"CREATE TEMP TABLE ai_resource (
            id BIGINT PRIMARY KEY,
            api_code TEXT,
            catalog_key TEXT,
            deleted_at TIMESTAMPTZ,
            modality_code TEXT,
            model TEXT,
            organization_id BIGINT NOT NULL DEFAULT 0,
            provider_native_model TEXT,
            resource_code TEXT,
            resource_type TEXT,
            route_kind TEXT,
            status INTEGER,
            tenant_id BIGINT,
            vendor_code TEXT
)"#,
        r#"CREATE TEMP TABLE ai_resource_group (
            id BIGINT PRIMARY KEY,
            definition_organization_id BIGINT,
            definition_tenant_id BIGINT,
            deleted_at TIMESTAMPTZ,
            group_code TEXT,
            organization_id BIGINT NOT NULL DEFAULT 0,
            resource_group_id BIGINT,
            scope_organization_id BIGINT,
            scope_tenant_id BIGINT,
            status INTEGER,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_resource_binding (
            id BIGINT PRIMARY KEY,
            binding_scope TEXT,
            supplier_id BIGINT,
            supplier_code TEXT,
            account_group_id BIGINT,
            account_group_code TEXT,
            account_id BIGINT,
            account_code TEXT,
            resource_id BIGINT,
            resource_code TEXT,
            resource_group_code TEXT,
            route_kind TEXT,
            grant_type TEXT,
            priority INTEGER,
            deleted_at TIMESTAMPTZ,
            effective_from TIMESTAMPTZ,
            effective_to TIMESTAMPTZ,
            organization_id BIGINT NOT NULL DEFAULT 0,
            status INTEGER,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_upstream_supplier (
            id BIGINT PRIMARY KEY,
            default_base_url TEXT,
            deleted_at TIMESTAMPTZ,
            organization_id BIGINT NOT NULL DEFAULT 0,
            protocols JSONB,
            status INTEGER,
            supplier_code TEXT,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_upstream_account (
            account_code TEXT,
            auth_method_code TEXT,
            billing_mode TEXT,
            contract_cost_multiplier NUMERIC(38, 12),
            credential_rotation_strategy TEXT,
            default_base_url TEXT,
            model_id BIGINT,
            preferred_endpoint_id BIGINT,
            protocols JSONB,
            region_code TEXT,
            retry_policy TEXT,
            supplier_code TEXT,
            timeout_ms INTEGER,
            id BIGINT PRIMARY KEY,
            deleted_at TIMESTAMPTZ,
            organization_id BIGINT NOT NULL DEFAULT 0,
            status INTEGER,
            supplier_id BIGINT,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_upstream_account_health_state (
            last_latency_ms INTEGER,
            consecutive_error_count INTEGER,
            updated_at TIMESTAMPTZ,
            id BIGINT PRIMARY KEY,
            account_id BIGINT,
            health_status INTEGER,
            organization_id BIGINT NOT NULL DEFAULT 0,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_upstream_supplier_endpoint (
            id BIGINT PRIMARY KEY,
            base_url TEXT,
            deleted_at TIMESTAMPTZ,
            endpoint_code TEXT,
            organization_id BIGINT NOT NULL DEFAULT 0,
            priority INTEGER,
            routing_weight INTEGER,
            status INTEGER,
            supplier_id BIGINT,
            tenant_id BIGINT,
            timeout_ms INTEGER
)"#,
        r#"CREATE TEMP TABLE ai_upstream_supplier_endpoint_health_state (
            id BIGINT PRIMARY KEY,
            endpoint_id BIGINT,
            health_status INTEGER,
            organization_id BIGINT NOT NULL DEFAULT 0,
            tenant_id BIGINT,
            updated_at TIMESTAMPTZ
)"#,
        r#"CREATE TEMP TABLE ai_upstream_account_credential (
            account_id BIGINT,
            credential_version INTEGER,
            expires_at TIMESTAMPTZ,
            is_active BOOLEAN,
            priority INTEGER,
            secret_ciphertext TEXT,
            secret_key_id TEXT,
            id BIGINT PRIMARY KEY,
            deleted_at TIMESTAMPTZ,
            organization_id BIGINT NOT NULL DEFAULT 0,
            status INTEGER,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_upstream_account_group_member (
            id BIGINT PRIMARY KEY,
            account_group_id BIGINT,
            account_id BIGINT,

            deleted_at TIMESTAMPTZ,
            effective_from TIMESTAMPTZ,
            effective_to TIMESTAMPTZ,
            enabled BOOLEAN,
            organization_id BIGINT NOT NULL DEFAULT 0,
            priority INTEGER,
            routing_weight INTEGER,
            status INTEGER,
            tenant_id BIGINT
)"#,
        r#"CREATE TEMP TABLE ai_upstream_supplier_auth_method (
            auth_method_code TEXT,
            runtime_auth_config TEXT,
            id BIGINT PRIMARY KEY,
            tenant_id BIGINT,
            organization_id BIGINT NOT NULL DEFAULT 0,
            supplier_id BIGINT,
            auth_type TEXT,
            status INTEGER,
            deleted_at TIMESTAMPTZ
)"#,
        r#"CREATE TEMP TABLE ai_resource_group_item (
            id BIGINT PRIMARY KEY,
            child_resource_group_code TEXT,
            child_resource_group_id BIGINT,
            deleted_at TIMESTAMPTZ,
            organization_id BIGINT NOT NULL DEFAULT 0,
            resource_code TEXT,
            resource_group_code TEXT,
            resource_group_id BIGINT,
            resource_id BIGINT,
            status INTEGER,
            tenant_id BIGINT
)"#,
    ] {
        sqlx::query(statement).execute(&pool).await.unwrap();
    }

    let rows = sqlx::query(PricingCatalogSql::load_upstream_account_routes())
        .bind(30_i64)
        .fetch_all(&pool)
        .await
        .unwrap_or_else(|error| panic!("authoritative route query failed: {error}"));

    assert!(rows.is_empty());
    pool.close().await;
}

/// The catalog generation probe is a single indexed row read, and a price write
/// must move it forward. This asserts the two properties the refresh worker
/// depends on: the probe reads the partition counter, and a bump is monotonic.
#[tokio::test]
async fn postgres_loader_reads_a_monotonic_catalog_generation() {
    let database_url = match std::env::var(POSTGRES_TEST_DATABASE_URL) {
        Ok(value) if !value.trim().is_empty() => value,
        _ => {
            eprintln!(
                "skipping Postgres catalog generation test; set {POSTGRES_TEST_DATABASE_URL} to run it"
            );
            return;
        }
    };
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect(&database_url)
        .await
        .unwrap();

    // A missing counter is reported as "no generation", never as zero: the
    // worker must keep its previous behaviour when the counter is absent.
    let loader = PostgresPricingCatalogLoader::new(pool.clone());
    let absent = loader
        .load_pricing_catalog_generation("partition-that-does-not-exist")
        .await
        .unwrap();
    assert_eq!(None, absent);

    // The seeded whole-catalog counter is present and readable.
    let seeded = loader.load_pricing_catalog_generation("").await.unwrap();
    if let Some(first) = seeded {
        let second = sqlx::query_scalar::<_, i64>(
            "SELECT cloudrouter_bump_catalog_generation('pricing_catalog', '', 0, 0, 'test', 'assert')",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        assert!(
            second > first,
            "a catalog bump must move the generation forward ({first} -> {second})"
        );

        let reloaded = loader.load_pricing_catalog_generation("").await.unwrap();
        assert_eq!(
            Some(second),
            reloaded,
            "the probe must observe the bumped generation"
        );
    }

    pool.close().await;
}
