use std::collections::BTreeMap;

use sqlx::{PgPool, Row};

use crate::application::{UpstreamCredentialSecretCodec, UpstreamCredentialSecretContext};
use crate::domain::{
    DecimalValue, DomainError, DomainResult, DEFAULT_PROVIDER_CIRCUIT_BREAKER_RECOVERY_WINDOW_SECONDS,
};
use crate::infrastructure::sql::catalog::{PricingCatalogRows, SqlPricingCatalogSnapshot};
use crate::infrastructure::sql::model_catalog_import::{
    merge_runtime_pricing_dictionary_rows, runtime_pricing_dictionary_rows,
};
use crate::infrastructure::sql::postgres::error::PostgresCatalogLoadError;
use crate::infrastructure::sql::postgres::row_mapping;
use crate::infrastructure::sql::routing_config_change::AI_ROUTING_CONFIG_SCOPE;
use crate::infrastructure::sql::rows::{
    GatewayApiKeyRow, ModelApiEndpointRow, ModelVideoProfileRow,
};
use crate::infrastructure::sql::PricingCatalogSql;
use crate::ports::{
    ApiKeyManagementReadFuture, GatewayApiKeyListPage, GatewayApiKeyManagementReadStore,
    GatewayApiKeyManagementSnapshot, ListGatewayApiKeysQuery, UpstreamRouteGateDiagnosis,
};

/// Catalog scope of the pricing generation counter (migration
/// `0007_pricing_catalog_generation`).
const PRICING_CATALOG_SCOPE: &str = "pricing_catalog";

/// Live billable usage per API key for the current subject. Canonical
/// charge lines win; legacy `ai_metering_usage` facts are included only when
/// no canonical rating decision exists for the same invocation.
const LOAD_API_KEY_USED_QUOTAS: &str = r#"
WITH billable_usage AS (
    SELECT
        m.api_key_id,
        c.amount
    FROM cloudrouter_charge_line c
    JOIN cloudrouter_rating_decision d
      ON d.tenant_id = c.tenant_id
     AND d.organization_id = c.organization_id
     AND d.id = c.rating_decision_id
    JOIN cloudrouter_usage_measurement m
      ON m.tenant_id = d.tenant_id
     AND m.organization_id = d.organization_id
     AND m.id = d.measurement_id
    WHERE c.status = 1
      AND c.charge_status IN ('rated', 'settled')
      AND c.amount > 0
      AND c.tenant_id = $1
      AND c.organization_id = $2
      AND c.user_id = $3
      AND m.api_key_id IS NOT NULL
      AND m.api_key_id > 0
      AND d.status = 1
      AND d.decision_status = 'rated'
      AND d.billability = 'chargeable'
    UNION ALL
    SELECT
        legacy.api_key_id,
        legacy.customer_charge_amount AS amount
    FROM ai_metering_usage legacy
    WHERE legacy.status = 1
      AND COALESCE(legacy.customer_charge_amount, 0) > 0
      AND legacy.tenant_id = $1
      AND legacy.organization_id = $2
      AND legacy.user_id = $3
      AND legacy.api_key_id IS NOT NULL
      AND legacy.api_key_id > 0
      AND NOT EXISTS (
          SELECT 1
          FROM cloudrouter_rating_decision current_decision
          WHERE current_decision.tenant_id = legacy.tenant_id
            AND current_decision.organization_id = legacy.organization_id
            AND current_decision.invocation_id = legacy.request_id
            AND current_decision.status = 1
      )
)
SELECT
    api_key_id,
    CAST(COALESCE(SUM(amount), 0) AS TEXT) AS used_amount
FROM billable_usage
GROUP BY api_key_id
ORDER BY api_key_id ASC
"#;

pub struct PostgresPricingCatalogLoader {
    pool: PgPool,
    credential_secret_codec:
        Option<std::sync::Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>>,
    circuit_breaker_recovery_window_seconds: i64,
}

impl PostgresPricingCatalogLoader {
    pub fn new(pool: PgPool) -> Self {
        Self {
            pool,
            credential_secret_codec: None,
            circuit_breaker_recovery_window_seconds:
                default_circuit_breaker_recovery_window_seconds(),
        }
    }

    pub fn with_credential_secret_codec(
        pool: PgPool,
        credential_secret_codec: std::sync::Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
    ) -> Self {
        Self {
            pool,
            credential_secret_codec: Some(credential_secret_codec),
            circuit_breaker_recovery_window_seconds:
                default_circuit_breaker_recovery_window_seconds(),
        }
    }

    pub fn with_circuit_breaker_recovery_window_seconds(mut self, seconds: u64) -> Self {
        self.circuit_breaker_recovery_window_seconds = i64::try_from(seconds).unwrap_or(i64::MAX);
        self
    }

    pub async fn load_rows(&self) -> Result<PricingCatalogRows, PostgresCatalogLoadError> {
        let dictionary = runtime_pricing_dictionary_rows()?;
        // M-4: wrap all catalog SELECTs in a single transaction so the
        // pointer-swapped snapshot reflects one consistent database state.
        // Without this, interleaved writes between individual SELECTs could
        // produce a snapshot that mixes old and new rows (e.g. a routing rule
        // referencing a model mapping that was just deleted).
        let mut tx = self
            .pool
            .begin()
            .await
            .map_err(PostgresCatalogLoadError::from)?;
        sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
            .execute(&mut *tx)
            .await
            .map_err(PostgresCatalogLoadError::from)?;
        let api_keys = self.load_api_key_rows(&mut *tx).await?;
        let database_rows = merge_runtime_pricing_dictionary_rows(
            dictionary,
            row_mapping::load_vendors(&mut *tx, PricingCatalogSql::load_vendors()).await?,
            row_mapping::load_models(&mut *tx, PricingCatalogSql::load_models()).await?,
            row_mapping::load_prices(&mut *tx, PricingCatalogSql::load_prices()).await?,
        );
        let upstream_account_routes = row_mapping::load_upstream_account_routes(
            &mut *tx,
            PricingCatalogSql::load_upstream_account_routes(),
            self.circuit_breaker_recovery_window_seconds,
        )
        .await?;
        // Diagnosis is best-effort: a failed diagnostic query (e.g. an older
        // schema) must never block the snapshot refresh itself.
        let upstream_route_gate_diagnosis = if upstream_account_routes.is_empty() {
            match diagnose_upstream_route_gates(&mut *tx).await {
                Ok(diagnosis) => Some(diagnosis),
                Err(error) => {
                    tracing::warn!(
                        %error,
                        "upstream route gate diagnosis failed; snapshot continues without it"
                    );
                    None
                }
            }
        } else {
            None
        };
        let rows = PricingCatalogRows {
            vendors: database_rows.vendors,
            models: database_rows.models,
            model_video_profiles: load_model_video_profiles(&mut *tx).await?,
            model_api_endpoints: load_model_api_endpoints(&mut *tx).await?,
            // Model routes are derived from the effective resource entitlements carried by
            // upstream account routes. Keeping a second SQL authority here would allow the two
            // snapshots to disagree and would reintroduce the retired channel tables.
            model_upstream_routes: Vec::new(),
            upstream_account_routes,
            upstream_route_gate_diagnosis,
            model_mappings: row_mapping::load_model_mappings(
                &mut *tx,
                PricingCatalogSql::load_model_mappings(),
            )
            .await?,
            pricing_plans: row_mapping::load_pricing_plans(
                &mut *tx,
                PricingCatalogSql::load_pricing_plans(),
            )
            .await?,
            pricing_rules: row_mapping::load_pricing_rules(
                &mut *tx,
                PricingCatalogSql::load_pricing_rules(),
            )
            .await?,
            account_rate_cards: row_mapping::load_account_rate_cards(
                &mut *tx,
                PricingCatalogSql::load_account_rate_cards(),
            )
            .await?,
            upstream_account_groups: row_mapping::load_upstream_account_groups(
                &mut *tx,
                PricingCatalogSql::load_upstream_account_groups(),
            )
            .await?,
            upstream_account_group_member_support_scopes:
                row_mapping::load_upstream_account_group_member_support_scopes(
                    &mut *tx,
                    PricingCatalogSql::load_upstream_account_group_member_support_scopes(),
                )
                .await?,
            user_account_group_routes: row_mapping::load_user_account_group_routes(
                &mut *tx,
                PricingCatalogSql::load_user_account_group_routes(),
            )
            .await?,
            upstream_supplier_model_access: row_mapping::load_upstream_supplier_model_access(
                &mut *tx,
                PricingCatalogSql::load_upstream_supplier_model_access(),
            )
            .await?,
            upstream_account_model_access: row_mapping::load_upstream_account_model_access(
                &mut *tx,
                PricingCatalogSql::load_upstream_account_model_access(),
            )
            .await?,
            api_keys,
            access_policies: row_mapping::load_access_policies(
                &mut *tx,
                PricingCatalogSql::load_access_policies(),
            )
            .await?,
            quota_policies: row_mapping::load_quota_policies(
                &mut *tx,
                PricingCatalogSql::load_quota_policies(),
            )
            .await?,
            gateway_risk_rules: row_mapping::load_gateway_risk_rules(
                &mut *tx,
                PricingCatalogSql::load_gateway_risk_rules(),
            )
            .await?,
            group_resource_prices: row_mapping::load_group_resource_prices(
                &mut *tx,
                PricingCatalogSql::load_group_resource_prices(),
            )
            .await?,
            prices: database_rows.prices,
            default_regions: row_mapping::load_pricing_default_regions(
                &mut *tx,
                PricingCatalogSql::load_pricing_default_regions(),
            )
            .await?,
        };
        tx.commit().await.map_err(PostgresCatalogLoadError::from)?;
        Ok(rows)
    }

    pub async fn load_snapshot(
        &self,
    ) -> Result<SqlPricingCatalogSnapshot, PostgresCatalogLoadError> {
        let rows = self.load_rows().await?;
        let managed_provider_secrets = managed_provider_secrets_from_rows(
            &rows.upstream_account_routes,
            self.credential_secret_codec.as_deref(),
        )?;
        Ok(
            SqlPricingCatalogSnapshot::from_rows_and_managed_provider_secrets(
                rows,
                managed_provider_secrets,
            )?,
        )
    }

    /// Returns a routing-config change fingerprint.
    ///
    /// The fingerprint combines the explicit `ai_config_version` counters
    /// (bumped transactionally by upstream account/group/resource admin
    /// writes) with the max `updated_at` of every other low-frequency catalog
    /// source: gateway api keys and their group bindings, the model catalog
    /// (models/vendors/mappings/prices), the routing resource directory, and
    /// every table feeding `load_upstream_account_routes` (suppliers, auth
    /// methods, endpoints, accounts, credentials, group members, resource
    /// bindings), plus the account-group declarations themselves
    /// (`ai_upstream_account_group` support scope, `ai_model_access_policy`
    /// blacklist/whitelist, per-group resource prices) and the per-user
    /// model→group routing rules — writes that bypass the admin API's
    /// config-version bump (direct SQL, the app-side user-rule store) must
    /// still be detected. Any change to those sources therefore triggers a catalog
    /// refresh within one probe interval instead of waiting for the fallback
    /// tick — including out-of-band writes that bypass the admin API and its
    /// config-version bump (manual SQL fixes, other instances, restores).
    ///
    /// High-frequency tables (health state, metric snapshots, sticky object
    /// routes, metering) are deliberately excluded so routine request traffic
    /// never forces a full reload.
    /// Returns the pricing-catalog generation for one partition.
    ///
    /// This counter is bumped only by triggers on price-affecting tables. It is
    /// therefore **not** a sufficient freshness probe for the full routing /
    /// pricing snapshot: upstream account, credential, group-membership, and
    /// model-access writes do not bump it. Runtime refresh workers (both the
    /// gateway and the app API) must use [`Self::load_routing_config_version`].
    /// This pricing-only probe is kept for pricing diagnostics and tests.
    ///
    /// The counter itself is a single indexed row maintained by database
    /// triggers on every price-affecting write, instead of aggregating
    /// `MAX(updated_at)` across the tables that feed the snapshot:
    ///
    /// * one row instead of 23 full-table aggregates per probe interval;
    /// * monotonic by construction, so an equal-timestamp write or a clock skew
    ///   can never hide a real change;
    /// * never pulled backwards by a row carrying an older timestamp.
    ///
    /// A missing counter yields `None` so callers keep the previous
    /// "probe failed, attempt a full refresh" behaviour.
    pub async fn load_pricing_catalog_generation(
        &self,
        partition_key: &str,
    ) -> Result<Option<i64>, PostgresCatalogLoadError> {
        sqlx::query_scalar::<_, i64>(
            r#"
            SELECT generation
            FROM cloudrouter_catalog_generation
            WHERE config_scope = $1
              AND partition_key = $2
              AND deleted_at IS NULL
            LIMIT 1
            "#,
        )
        .bind(PRICING_CATALOG_SCOPE)
        .bind(partition_key)
        .fetch_optional(&self.pool)
        .await
        .map_err(PostgresCatalogLoadError::from)
    }

    pub async fn load_routing_config_version(&self) -> Result<String, PostgresCatalogLoadError> {
        sqlx::query_scalar(
            r#"
            SELECT md5(string_agg(fingerprint_part, '|' ORDER BY fingerprint_part))
            FROM (
                SELECT 'cv-global:' || COALESCE((
                    SELECT config_version
                    FROM ai_config_version
                    WHERE tenant_id = 0
                      AND organization_id = 0
                      AND config_scope = $1
                      AND status = 1
                      AND deleted_at IS NULL
                    LIMIT 1
                ), 0)::text AS fingerprint_part
                UNION ALL
                SELECT 'cv-tenant:' || COALESCE(SUM(config_version), 0)::text
                FROM ai_config_version
                WHERE config_scope = $2
                  AND status = 1
                  AND deleted_at IS NULL
                  AND NOT (tenant_id = 0 AND organization_id = 0)
                UNION ALL
                SELECT 'api-key:' || COALESCE(MAX(updated_at)::text, '')
                FROM iam_gateway_api_key
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'api-key-group:' || COALESCE(MAX(updated_at)::text, '')
                FROM iam_gateway_api_key_account_group
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'model-vendor:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model_vendor
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'model:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'mapping-rule:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model_mapping_rule
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'mapping-binding:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model_mapping_rule_binding
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'pricing-book:' || COALESCE(MAX(updated_at)::text, '')
                FROM pricing_price_book
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'pricing-rate:' || COALESCE(MAX(updated_at)::text, '')
                FROM pricing_rate
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'pricing-default-region:' || COALESCE(MAX(updated_at)::text, '')
                FROM pricing_default_region
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'cloudrouter-pricing-plan:' || COALESCE(MAX(updated_at)::text, '')
                FROM cloudrouter_pricing_plan
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'cloudrouter-pricing-rule:' || COALESCE(MAX(updated_at)::text, '')
                FROM cloudrouter_pricing_rule
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'resource:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_resource
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'resource-group:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_resource_group
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'resource-group-item:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_resource_group_item
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'upstream-supplier:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_supplier
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'upstream-auth-method:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_supplier_auth_method
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'upstream-endpoint:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_supplier_endpoint
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'upstream-account:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_account
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'upstream-credential:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_account_credential
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'group-member:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_account_group_member
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'resource-binding:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_resource_binding
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'upstream-account-group:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_upstream_account_group
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'model-access-policy:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model_access_policy
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'user-account-group-route:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_user_account_group_route
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'group-resource-price:' || COALESCE(MAX(updated_at)::text, '')
                FROM cloudrouter_group_resource_price
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'account-rate-card:' || COALESCE(MAX(updated_at)::text, '')
                FROM cloudrouter_account_rate_card
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'model-video-profile:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model_video_profile
                WHERE deleted_at IS NULL
                UNION ALL
                SELECT 'model-api-endpoint:' || COALESCE(MAX(updated_at)::text, '')
                FROM ai_model_api_endpoint
                WHERE deleted_at IS NULL
            ) fingerprint_parts
            "#,
        )
        .bind(AI_ROUTING_CONFIG_SCOPE)
        .bind(AI_ROUTING_CONFIG_SCOPE)
        .fetch_one(&self.pool)
        .await
        .map_err(PostgresCatalogLoadError::from)
    }

    async fn load_api_key_rows<'e, E>(
        &self,
        executor: E,
    ) -> Result<Vec<GatewayApiKeyRow>, PostgresCatalogLoadError>
    where
        E: sqlx::Executor<'e, Database = sqlx::Postgres>,
    {
        row_mapping::load_api_keys(executor, PricingCatalogSql::load_api_keys())
            .await
            .map_err(PostgresCatalogLoadError::from)
    }
}

fn default_circuit_breaker_recovery_window_seconds() -> i64 {
    i64::try_from(DEFAULT_PROVIDER_CIRCUIT_BREAKER_RECOVERY_WINDOW_SECONDS).unwrap_or(i64::MAX)
}

/// Loads the catalog's declared video pricing tiers inside the catalog load
/// transaction.
///
/// Unlike the gate diagnosis this is not best-effort: a missing tier table
/// would silently make every conditional video rate unpriceable, so a failure
/// fails the snapshot load instead of degrading to an empty index.
async fn load_model_video_profiles<'e, E>(
    executor: E,
) -> Result<Vec<ModelVideoProfileRow>, PostgresCatalogLoadError>
where
    E: sqlx::Executor<'e, Database = sqlx::Postgres>,
{
    let rows = sqlx::query(PricingCatalogSql::load_model_video_profiles())
        .fetch_all(executor)
        .await
        .map_err(PostgresCatalogLoadError::from)?;
    use sqlx::Row;
    rows.into_iter()
        .map(|row| {
            Ok(ModelVideoProfileRow {
                model_catalog_key: row.try_get("model_catalog_key")?,
                generation_mode: row.try_get("generation_mode")?,
                resolution: row.try_get("resolution")?,
                resolution_tier_code: row.try_get("resolution_tier_code")?,
                duration_tier_code: row.try_get("duration_tier_code")?,
                duration_tier_codes: parse_string_array(
                    &row.try_get::<String, _>("duration_tier_codes_json")?,
                    "ai_model_video_profile.duration_tier_codes",
                )?,
                pricing_tier_codes: parse_string_array(
                    &row.try_get::<String, _>("pricing_tier_codes_json")?,
                    "ai_model_video_profile.pricing_tier_codes",
                )?,
                is_default: row.try_get("is_default")?,
                sort_order: row.try_get("sort_order")?,
            })
        })
        .collect::<Result<Vec<_>, sqlx::Error>>()
        .map_err(PostgresCatalogLoadError::from)
}

/// Loads the api-endpoint ↔ catalog-model binding.
///
/// Like the tier table this is not best-effort: an empty index makes every
/// api-route unpriceable, which is exactly the failure mode it exists to
/// prevent, so a load error fails the snapshot instead of degrading silently.
async fn load_model_api_endpoints<'e, E>(
    executor: E,
) -> Result<Vec<ModelApiEndpointRow>, PostgresCatalogLoadError>
where
    E: sqlx::Executor<'e, Database = sqlx::Postgres>,
{
    let rows = sqlx::query(PricingCatalogSql::load_model_api_endpoints())
        .fetch_all(executor)
        .await
        .map_err(PostgresCatalogLoadError::from)?;
    use sqlx::Row;
    rows.into_iter()
        .map(|row| {
            Ok(ModelApiEndpointRow {
                endpoint_code: row.try_get("endpoint_code")?,
                catalog_key: row.try_get("catalog_key")?,
                vendor_code: row.try_get("vendor_code")?,
                supported: row.try_get("supported")?,
            })
        })
        .collect::<Result<Vec<_>, sqlx::Error>>()
        .map_err(PostgresCatalogLoadError::from)
}

/// 解析 jsonb 字符串数组列。目录里的 `durationTierCodes` / `pricingTierCodes`
/// 是可选字段，落库后为 `NULL` 或 `[]`；非数组或含非字符串元素视为目录数据损坏，
/// 而不是静默丢档位——丢档位会让"有价却说无价"重新出现。
fn parse_string_array(value: &str, field: &str) -> Result<Vec<String>, sqlx::Error> {
    let decoded = serde_json::from_str::<serde_json::Value>(value).map_err(|error| {
        sqlx::Error::Decode(format!("{field} is not valid json: {error}").into())
    })?;
    let serde_json::Value::Array(items) = decoded else {
        return Err(sqlx::Error::Decode(
            format!("{field} must be a json array").into(),
        ));
    };
    items
        .into_iter()
        .map(|item| {
            item.as_str()
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .map(str::to_owned)
                .ok_or_else(|| {
                    sqlx::Error::Decode(format!("{field} entries must be non-empty strings").into())
                })
        })
        .collect()
}

/// Runs the per-gate account-pool diagnosis inside the catalog load
/// transaction. The caller treats failures as best-effort (degrading to no
/// diagnosis) so the snapshot refresh itself is never blocked by it.
async fn diagnose_upstream_route_gates<'e, E>(
    executor: E,
) -> Result<UpstreamRouteGateDiagnosis, PostgresCatalogLoadError>
where
    E: sqlx::Executor<'e, Database = sqlx::Postgres>,
{
    let row = sqlx::query(PricingCatalogSql::diagnose_upstream_route_gates())
        .fetch_one(executor)
        .await
        .map_err(PostgresCatalogLoadError::from)?;
    use sqlx::Row;
    Ok(UpstreamRouteGateDiagnosis {
        enabled_suppliers: row.get("enabled_suppliers"),
        enabled_accounts: row.get("enabled_accounts"),
        auth_method_matched_accounts: row.get("auth_method_matched_accounts"),
        active_credential_accounts: row.get("active_credential_accounts"),
        group_member_accounts: row.get("group_member_accounts"),
        base_url_resolvable_accounts: row.get("base_url_resolvable_accounts"),
    })
}

fn managed_provider_secrets_from_rows(
    upstream_account_routes: &[crate::infrastructure::sql::rows::UpstreamAccountRouteRow],
    credential_secret_codec: Option<&(dyn UpstreamCredentialSecretCodec + Send + Sync)>,
) -> DomainResult<BTreeMap<String, String>> {
    let mut secrets = BTreeMap::new();
    for row in upstream_account_routes {
        let Some(credential_id) = row.credential_id else {
            continue;
        };
        let Some(secret_ref) = row.secret_ref.as_deref() else {
            continue;
        };
        let Some(ciphertext) = row.secret_ciphertext.as_deref() else {
            continue;
        };
        let Some(key_id) = row.secret_key_id.as_deref() else {
            continue;
        };
        collect_managed_provider_secret(
            &mut secrets,
            secret_ref,
            UpstreamCredentialSecretContext::new(
                row.tenant_id,
                row.organization_id,
                row.account_id,
                credential_id,
            ),
            key_id,
            ciphertext,
            credential_secret_codec,
        )?;
    }
    Ok(secrets)
}

fn collect_managed_provider_secret(
    secrets: &mut BTreeMap<String, String>,
    secret_ref: &str,
    context: UpstreamCredentialSecretContext,
    key_id: &str,
    ciphertext: &str,
    credential_secret_codec: Option<&(dyn UpstreamCredentialSecretCodec + Send + Sync)>,
) -> DomainResult<()> {
    let Some(credential_secret_codec) = credential_secret_codec else {
        return Err(DomainError::new(
            "upstream account credential requires an encrypted secret codec",
        ));
    };
    secrets.insert(
        secret_ref.trim().to_owned(),
        credential_secret_codec.decode_secret(context, key_id, ciphertext)?,
    );
    Ok(())
}

impl GatewayApiKeyManagementReadStore for PostgresPricingCatalogLoader {
    fn load_gateway_api_key_management_snapshot<'a>(
        &'a self,
    ) -> ApiKeyManagementReadFuture<'a, GatewayApiKeyManagementSnapshot> {
        Box::pin(async move {
            let rows = self.load_rows().await.map_err(postgres_load_error)?;
            let managed_provider_secrets = managed_provider_secrets_from_rows(
                &rows.upstream_account_routes,
                self.credential_secret_codec.as_deref(),
            )?;
            let snapshot = SqlPricingCatalogSnapshot::from_rows_and_managed_provider_secrets(
                rows,
                managed_provider_secrets,
            )?;
            let management = GatewayApiKeyManagementSnapshot::from_pricing_catalog(&snapshot);
            Ok(management)
        })
    }

    fn list_gateway_api_keys<'a>(
        &'a self,
        query: ListGatewayApiKeysQuery,
    ) -> ApiKeyManagementReadFuture<'a, GatewayApiKeyListPage> {
        Box::pin(async move {
            let search = query
                .q
                .as_ref()
                .map(|value| format!("%{}%", value.to_lowercase()));
            let base_sql = gateway_api_keys_base_sql();
            let rows = row_mapping::load_api_keys_paginated(
                &self.pool,
                &base_sql,
                row_mapping::ApiKeyPageQuery {
                    tenant_id: query.tenant_id,
                    organization_id: query.organization_id,
                    user_id: query.user_id,
                    search: search.as_deref(),
                    page_size: query.page_size,
                    offset: query.offset,
                },
            )
            .await
            .map_err(sqlx_load_error)?;
            let total = row_mapping::count_api_keys_paginated(
                &self.pool,
                &base_sql,
                query.tenant_id,
                query.organization_id,
                query.user_id,
                search.as_deref(),
            )
            .await
            .map_err(sqlx_load_error)?;
            // Read paths never re-display the secret: API keys are
            // write-only credentials disclosed once at creation. Rows keep
            // `raw_key: None` and reads expose only the masked key.
            let items = rows
                .iter()
                .cloned()
                .map(GatewayApiKeyRow::try_into_domain)
                .collect::<DomainResult<Vec<_>>>()?;
            Ok(GatewayApiKeyListPage {
                items,
                total,
                page_no: query.page_no,
                page_size: query.page_size,
            })
        })
    }

    fn load_api_key_used_quotas<'a>(
        &'a self,
        tenant_id: i64,
        organization_id: i64,
        user_id: i64,
    ) -> ApiKeyManagementReadFuture<'a, Vec<(i64, String)>> {
        Box::pin(async move {
            let rows = sqlx::query(LOAD_API_KEY_USED_QUOTAS)
                .bind(tenant_id)
                .bind(organization_id)
                .bind(user_id)
                .fetch_all(&self.pool)
                .await
                .map_err(sqlx_load_error)?;
            rows.into_iter()
                .map(|row| {
                    let api_key_id = row
                        .try_get::<i64, _>("api_key_id")
                        .map_err(sqlx_load_error)?;
                    let raw_amount = row
                        .try_get::<String, _>("used_amount")
                        .map_err(sqlx_load_error)?;
                    let amount = DecimalValue::parse(&raw_amount)?;
                    Ok((api_key_id, amount.to_fixed_string(6)))
                })
                .collect()
        })
    }
}

fn postgres_load_error(error: PostgresCatalogLoadError) -> DomainError {
    DomainError::new(error.to_string())
}

fn sqlx_load_error(error: sqlx::Error) -> DomainError {
    DomainError::new(error.to_string())
}

fn gateway_api_keys_base_sql() -> String {
    let base = PricingCatalogSql::load_api_keys().trim();
    base.strip_suffix("ORDER BY updated_at DESC, id DESC")
        .unwrap_or(base)
        .to_owned()
}

#[cfg(test)]
mod tests {
    use super::managed_provider_secrets_from_rows;
    use crate::application::{UpstreamCredentialSecretCodec, UpstreamCredentialSecretContext};
    use crate::infrastructure::crypto::RingAeadCredentialSecretCodec;
    use crate::infrastructure::sql::rows::UpstreamAccountRouteRow;

    #[test]
    fn managed_upstream_credentials_are_decrypted_only_at_the_loader_boundary() {
        let codec =
            RingAeadCredentialSecretCodec::new("test-upstream-credential-pepper-32-bytes").unwrap();
        let context = UpstreamCredentialSecretContext::new(100001, 200001, 11, 12);
        let encoded = codec
            .encode_secret(context, "sk-sensitive-upstream-secret")
            .unwrap();
        let rows = vec![UpstreamAccountRouteRow {
            tenant_id: 100001,
            organization_id: 200001,
            supplier_code: "openai".to_owned(),
            account_id: 11,
            credential_id: Some(12),
            credential_rotation: "default".to_owned(),
            credential_priority: 10,
            credential_weight: 100,
            contract_cost_multiplier: "1".to_owned(),
            last_latency_ms: None,
            account_consecutive_error_count: None,
            account_code: Some("primary".to_owned()),
            region_code: "global".to_owned(),
            billing_mode: "prepay".to_owned(),
            billing_enabled: true,
            mock_enabled: false,
            circuit_breaker_policy_json: None,
            supplier_id: 13,
            endpoint_id: Some(14),
            endpoint_code: Some("global".to_owned()),
            endpoint_priority: 10,
            endpoint_weight: 100,
            endpoint_health_status: 1,
            base_url: Some("https://api.openai.com/v1".to_owned()),
            account_default_base_url: None,
            account_protocols_json: "[]".to_owned(),
            supplier_default_base_url: None,
            supplier_protocols_json: "[]".to_owned(),
            secret_ref: Some("managed://upstream-account-credential/12".to_owned()),
            secret_ciphertext: Some(encoded.ciphertext.clone()),
            secret_key_id: Some(encoded.key_id.clone()),
            auth_type: Some("api_key".to_owned()),
            runtime_auth_config_json: r#"{"credentialTransport":"bearer","defaultHeaders":{}}"#
                .to_owned(),
            timeout_ms: Some(30_000),
            retry_policy_json: None,
            account_group_bindings_json: "[]".to_owned(),
            account_health_status: 1,
            credential_health_status: 1,
        }];

        let secrets = managed_provider_secrets_from_rows(&rows, Some(&codec)).unwrap();

        assert_eq!(
            Some(&"sk-sensitive-upstream-secret".to_owned()),
            secrets.get("managed://upstream-account-credential/12")
        );
        assert!(!secrets.contains_key(&encoded.ciphertext));
        assert!(managed_provider_secrets_from_rows(&rows, None).is_err());
    }
}
