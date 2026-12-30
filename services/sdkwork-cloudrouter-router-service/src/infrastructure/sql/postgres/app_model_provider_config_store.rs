//! PostgreSQL implementation of [`AppModelProviderConfigStore`].
//!
//! The provider document is derived from the organization's active upstream
//! suppliers. A supplier is exposed only while it is enabled, not deleted, and
//! has at least one enabled upstream account. Its model list comes from the
//! supplier allow-list when one is configured, otherwise from the active
//! account-group/membership declarations, and finally from the published model
//! catalog for the supplier's declared vendors. The supplier deny-list applies
//! last.
//!
//! The served version is a content hash of the projected providers, so any
//! supplier, account, group, model-list, or catalog change advances it even
//! when the source row timestamps did not move. `updatedAt` is the newest
//! relevant source timestamp.

use std::collections::BTreeMap;
use std::sync::Arc;

use sqlx::{PgPool, Row};

use crate::application::{
    model_modalities, ApiKeySecretHasher, ApiKeySecretStorageConfig, EntityUuidGenerator,
};
use crate::domain::{AiModel, DomainError, DomainResult, SessionAccountGroupModality};
use crate::infrastructure::sql::postgres::provider_api_key_issuer::ProviderApiKeyIssuer;
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::infrastructure::OsApiKeySecretGenerator;
use crate::ports::{
    AppModelProvider, AppModelProviderConfig, AppModelProviderConfigFuture,
    AppModelProviderConfigStore, AppModelProviderConfigSubject, AppModelProviderGroupName,
    AppModelProviderModel, AppModelProviderSetting, AppModelProviderSettingFuture,
    AppModelProviderSettingStore, AppModelProviderSettingSubject, ModelProviderDownloadStrategy,
    UpstreamAccountRouteCatalog, ORGANIZATION_POOL_PROVIDER_KEY,
};
use sdkwork_utils_rust::datetime::current_timestamp_string;
use sdkwork_utils_rust::sha256_hash;

const PROVIDER_CONFIG_SCHEMA_VERSION: &str = "1.0.0";
const MAX_PROVIDERS: usize = 64;
const MAX_PROVIDER_MODELS: usize = 1_000;
const DEFAULT_POOL_DISPLAY_NAME: &str = "Organization model pool";
const DEFAULT_POOL_DISPLAY_NAME_ZH_CN: &str = "组织模型池";

pub struct PostgresAppModelProviderConfigStore {
    catalog: Arc<dyn UpstreamAccountRouteCatalog + Send + Sync>,
    pool: PgPool,
    api_keys: ProviderApiKeyIssuer,
}

impl PostgresAppModelProviderConfigStore {
    pub fn new<C>(
        catalog: Arc<C>,
        pool: PgPool,
        api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
        api_key_secret_storage: ApiKeySecretStorageConfig,
    ) -> Self
    where
        C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
    {
        let api_keys = ProviderApiKeyIssuer::new(
            pool.clone(),
            api_key_hasher,
            api_key_secret_storage,
        );
        Self {
            catalog,
            pool,
            api_keys,
        }
    }
}

struct SupplierRow {
    id: i64,
    supplier_code: String,
    display_name: String,
    display_name_i18n: BTreeMap<String, String>,
    supplier_type: String,
    default_vendor_code: Option<String>,
    supported_vendor_codes: Vec<String>,
    protocol_code: String,
    protocols_json: String,
    sort_order: i32,
}

#[derive(Debug, Default, Clone)]
struct ModelListEntry {
    vendor_code: String,
    models: Vec<String>,
}

impl ModelListEntry {
    fn covers_whole_vendor(&self) -> bool {
        self.models.is_empty()
    }

    fn lists_model(&self, model: &str) -> bool {
        self.models
            .iter()
            .any(|candidate| candidate.eq_ignore_ascii_case(model))
    }
}

#[derive(Debug, Default, Clone)]
struct SupplierAccess {
    allow: Vec<ModelListEntry>,
    deny: Vec<ModelListEntry>,
}

fn push_access_entry(target: &mut Vec<ModelListEntry>, vendor_code: &str, model: Option<&str>) {
    let vendor_code = vendor_code.trim().to_ascii_lowercase();
    if vendor_code.is_empty() {
        return;
    }
    if let Some(entry) = target
        .iter_mut()
        .find(|entry| entry.vendor_code == vendor_code)
    {
        push_access_model(entry, model);
        return;
    }
    let models = model
        .map(str::trim)
        .filter(|model| !model.is_empty())
        .map(|model| vec![model.to_owned()])
        .unwrap_or_default();
    target.push(ModelListEntry {
        vendor_code,
        models,
    });
}

fn push_access_model(entry: &mut ModelListEntry, model: Option<&str>) {
    let Some(model) = model.map(str::trim).filter(|model| !model.is_empty()) else {
        // A null pattern is a whole-vendor declaration.
        entry.models.clear();
        return;
    };
    if entry.covers_whole_vendor() {
        return;
    }
    if !entry.lists_model(model) {
        entry.models.push(model.to_owned());
    }
}

fn parse_string_array(value: &str) -> Vec<String> {
    serde_json::from_str::<Vec<String>>(value).unwrap_or_default()
}

fn parse_i18n_map(value: &str) -> BTreeMap<String, String> {
    let Ok(serde_json::Value::Object(object)) =
        serde_json::from_str::<serde_json::Value>(value)
    else {
        return BTreeMap::new();
    };
    object
        .into_iter()
        .filter_map(|(locale, text)| {
            let locale = locale.trim();
            let text = text.as_str()?.trim();
            if locale.is_empty() || text.is_empty() {
                return None;
            }
            Some((locale.to_owned(), text.to_owned()))
        })
        .collect()
}

fn default_pool_display_name_i18n() -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    map.insert("en-US".to_owned(), DEFAULT_POOL_DISPLAY_NAME.to_owned());
    map.insert(
        "zh-CN".to_owned(),
        DEFAULT_POOL_DISPLAY_NAME_ZH_CN.to_owned(),
    );
    map
}

fn normalize_provider_key(value: &str) -> String {
    value.trim().to_ascii_lowercase()
}

fn model_modality_key(vendor_code: &str, model_id: &str) -> String {
    let model_id = model_id.trim();
    if model_id.contains('/') {
        model_id.to_ascii_lowercase()
    } else {
        format!(
            "{}/{}",
            vendor_code.trim().to_ascii_lowercase(),
            model_id.to_ascii_lowercase()
        )
    }
}

/// Whether a model may be served on the requested modality surface.
///
/// Catalog models declare their capabilities; an explicit operator model entry
/// the catalog does not describe keeps the operator's declaration because no
/// modality fact exists to reject it.
fn model_matches_modality(
    vendor_code: &str,
    model_id: &str,
    modality: SessionAccountGroupModality,
    catalog_modalities: &BTreeMap<String, Vec<SessionAccountGroupModality>>,
) -> bool {
    let key = model_modality_key(vendor_code, model_id);
    catalog_modalities
        .get(&key)
        .is_none_or(|modalities| modalities.contains(&modality))
}

fn parse_protocol_codes(value: &str) -> Vec<String> {
    let Ok(rows) = serde_json::from_str::<Vec<serde_json::Value>>(value) else {
        return Vec::new();
    };
    rows.into_iter()
        .filter_map(|row| {
            row.get("protocolCode")
                .or_else(|| row.get("protocol_code"))
                .and_then(serde_json::Value::as_str)
                .map(str::trim)
                .filter(|code| !code.is_empty())
                .map(str::to_owned)
        })
        .collect()
}

fn parse_model_list(value: &str) -> Vec<ModelListEntry> {
    let Ok(rows) = serde_json::from_str::<Vec<serde_json::Value>>(value) else {
        return Vec::new();
    };
    let mut entries = Vec::new();
    for row in rows {
        let vendor_code = row
            .get("vendorCode")
            .or_else(|| row.get("vendor_code"))
            .and_then(serde_json::Value::as_str)
            .map(str::trim)
            .unwrap_or_default()
            .to_ascii_lowercase();
        if vendor_code.is_empty() {
            continue;
        }
        let mut models = Vec::new();
        if let Some(values) = row.get("models").and_then(serde_json::Value::as_array) {
            for value in values {
                let Some(model) = value.as_str().map(str::trim) else {
                    continue;
                };
                if model.is_empty()
                    || models
                        .iter()
                        .any(|seen: &String| seen.eq_ignore_ascii_case(model))
                {
                    continue;
                }
                models.push(model.to_owned());
            }
        }
        match entries
            .iter_mut()
            .find(|entry: &&mut ModelListEntry| entry.vendor_code == vendor_code)
        {
            Some(existing) => {
                if existing.covers_whole_vendor() {
                    continue;
                }
                if models.is_empty() {
                    existing.models.clear();
                } else {
                    for model in models {
                        if !existing.lists_model(&model) {
                            existing.models.push(model);
                        }
                    }
                }
            }
            None => entries.push(ModelListEntry {
                vendor_code,
                models,
            }),
        }
    }
    entries
}

fn provider_api_for_supplier(protocol_code: &str, protocols_json: &str) -> (String, String) {
    let protocols = parse_protocol_codes(protocols_json);
    let candidates = if protocols.is_empty() {
        vec![protocol_code.to_owned()]
    } else {
        protocols
    };
    for candidate in &candidates {
        match candidate.trim().to_ascii_lowercase().as_str() {
            "openai_chat_completions" => {
                return (
                    "openai_chat_completions".to_owned(),
                    "openai-completions".to_owned(),
                )
            }
            "openai_responses" => {
                return ("openai_responses".to_owned(), "openai-responses".to_owned())
            }
            "anthropic_messages" => {
                return (
                    "anthropic_messages".to_owned(),
                    "anthropic-messages".to_owned(),
                )
            }
            _ => {}
        }
    }
    (
        "openai_chat_completions".to_owned(),
        "openai-completions".to_owned(),
    )
}

fn insert_model(
    models: &mut BTreeMap<String, AppModelProviderModel>,
    vendor_code: &str,
    model_id: &str,
    display_name: Option<&str>,
) {
    let vendor_code = vendor_code.trim().to_ascii_lowercase();
    let model_id = model_id.trim();
    if vendor_code.is_empty() || model_id.is_empty() {
        return;
    }
    let id = if model_id.contains('/') {
        model_id.to_owned()
    } else {
        format!("{vendor_code}/{model_id}")
    };
    models
        .entry(id.clone())
        .or_insert_with(|| AppModelProviderModel {
            id,
            name: display_name
                .map(str::trim)
                .filter(|name| !name.is_empty())
                .unwrap_or(model_id)
                .to_owned(),
            vendor_code,
            model_id: model_id.to_owned(),
        });
}

impl PostgresAppModelProviderConfigStore {
    async fn load_suppliers(
        &self,
        subject: AppModelProviderConfigSubject,
    ) -> DomainResult<Vec<SupplierRow>> {
        let rows = sqlx::query(
            r#"
            SELECT
                supplier.id,
                supplier.supplier_code,
                COALESCE(NULLIF(supplier.display_name, ''), supplier.supplier_name) AS display_name,
                supplier.display_name_i18n::text AS display_name_i18n,
                supplier.supplier_type,
                supplier.default_vendor_code,
                supplier.supported_vendor_codes::text AS supported_vendor_codes_json,
                supplier.protocol_code,
                supplier.protocols::text AS protocols_json,
                supplier.sort_order
            FROM ai_upstream_supplier supplier
            WHERE supplier.tenant_id = $1
              AND supplier.organization_id = $2
              AND supplier.status = 1
              AND supplier.deleted_at IS NULL
              AND EXISTS (
                  SELECT 1
                  FROM ai_upstream_account account
                  WHERE account.tenant_id = supplier.tenant_id
                    AND account.organization_id = supplier.organization_id
                    AND account.supplier_id = supplier.id
                    AND account.status = 1
                    AND account.deleted_at IS NULL
                    AND EXISTS (
                        SELECT 1
                        FROM ai_upstream_account_credential credential
                        WHERE credential.tenant_id = account.tenant_id
                          AND credential.organization_id = account.organization_id
                          AND credential.account_id = account.id
                          AND credential.deleted_at IS NULL
                          AND credential.status = 1
                          AND credential.is_active
                          AND (credential.expires_at IS NULL OR credential.expires_at > CURRENT_TIMESTAMP)
                          AND NULLIF(credential.secret_ciphertext, '') IS NOT NULL
                    )
                    AND EXISTS (
                        SELECT 1
                        FROM ai_upstream_account_health_state health
                        WHERE health.tenant_id = account.tenant_id
                          AND health.organization_id = account.organization_id
                          AND health.account_id = account.id
                          AND health.health_status = 1
                    )
                    AND EXISTS (
                        SELECT 1
                        FROM ai_upstream_account_group_member member
                        JOIN ai_upstream_account_group member_group
                          ON member_group.tenant_id = member.tenant_id
                         AND member_group.organization_id = member.organization_id
                         AND member_group.id = member.account_group_id
                         AND member_group.status = 1
                         AND member_group.deleted_at IS NULL
                        WHERE member.tenant_id = account.tenant_id
                          AND member.organization_id = account.organization_id
                          AND member.account_id = account.id
                          AND member.status = 1
                          AND member.enabled
                          AND member.deleted_at IS NULL
                          AND (member.effective_from IS NULL OR member.effective_from <= CURRENT_TIMESTAMP)
                          AND (member.effective_to IS NULL OR member.effective_to > CURRENT_TIMESTAMP)
                    )
              )
            ORDER BY supplier.sort_order ASC, supplier.id ASC
            LIMIT $3
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(MAX_PROVIDERS as i64)
        .fetch_all(&self.pool)
        .await
        .map_err(|error| {
            DomainError::new(format!(
                "model provider suppliers could not be read: {error}"
            ))
        })?;
        rows.into_iter()
            .map(|row| {
                Ok(SupplierRow {
                    id: row.try_get("id").map_err(map_row_error)?,
                    supplier_code: row.try_get("supplier_code").map_err(map_row_error)?,
                    display_name: row.try_get("display_name").map_err(map_row_error)?,
                    display_name_i18n: row
                        .try_get::<String, _>("display_name_i18n")
                        .map(|value| parse_i18n_map(&value))
                        .unwrap_or_default(),
                    supplier_type: row.try_get("supplier_type").map_err(map_row_error)?,
                    default_vendor_code: row
                        .try_get("default_vendor_code")
                        .map_err(map_row_error)?,
                    supported_vendor_codes: parse_string_array(
                        &row.try_get::<String, _>("supported_vendor_codes_json")
                            .unwrap_or_else(|_| "[]".to_owned()),
                    ),
                    protocol_code: row.try_get("protocol_code").map_err(map_row_error)?,
                    protocols_json: row
                        .try_get::<String, _>("protocols_json")
                        .unwrap_or_else(|_| "[]".to_owned()),
                    sort_order: row.try_get("sort_order").map_err(map_row_error)?,
                })
            })
            .collect()
    }

    async fn load_group_models(
        &self,
        subject: AppModelProviderConfigSubject,
    ) -> DomainResult<BTreeMap<i64, Vec<ModelListEntry>>> {
        let rows = sqlx::query(
            r#"
            SELECT
                account.supplier_id,
                group_row.supported_models::text AS group_models_json,
                member.supported_models::text AS member_models_json
            FROM ai_upstream_account_group group_row
            JOIN ai_upstream_account_group_member member
              ON member.tenant_id = group_row.tenant_id
             AND member.organization_id = group_row.organization_id
             AND member.account_group_id = group_row.id
             AND member.status = 1
             AND member.enabled
             AND member.deleted_at IS NULL
            JOIN ai_upstream_account account
              ON account.tenant_id = member.tenant_id
             AND account.organization_id = member.organization_id
             AND account.id = member.account_id
             AND account.status = 1
             AND account.deleted_at IS NULL
             AND EXISTS (
                 SELECT 1
                 FROM ai_upstream_account_credential credential
                 WHERE credential.tenant_id = account.tenant_id
                   AND credential.organization_id = account.organization_id
                   AND credential.account_id = account.id
                   AND credential.deleted_at IS NULL
                   AND credential.status = 1
                   AND credential.is_active
                   AND (credential.expires_at IS NULL OR credential.expires_at > CURRENT_TIMESTAMP)
                   AND NULLIF(credential.secret_ciphertext, '') IS NOT NULL
             )
             AND EXISTS (
                 SELECT 1
                 FROM ai_upstream_account_health_state health
                 WHERE health.tenant_id = account.tenant_id
                   AND health.organization_id = account.organization_id
                   AND health.account_id = account.id
                   AND health.health_status = 1
             )
            WHERE group_row.tenant_id = $1
              AND group_row.organization_id = $2
              AND group_row.status = 1
              AND group_row.deleted_at IS NULL
              AND (member.effective_from IS NULL OR member.effective_from <= CURRENT_TIMESTAMP)
              AND (member.effective_to IS NULL OR member.effective_to > CURRENT_TIMESTAMP)
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .fetch_all(&self.pool)
        .await
        .map_err(|error| {
            DomainError::new(format!(
                "model provider group models could not be read: {error}"
            ))
        })?;
        let mut models: BTreeMap<i64, Vec<ModelListEntry>> = BTreeMap::new();
        for row in rows {
            let supplier_id: i64 = row.try_get("supplier_id").map_err(map_row_error)?;
            let group_models = row
                .try_get::<String, _>("group_models_json")
                .map(|value| parse_model_list(&value))
                .unwrap_or_default();
            let member_models = row
                .try_get::<String, _>("member_models_json")
                .map(|value| parse_model_list(&value))
                .unwrap_or_default();
            let entries = models.entry(supplier_id).or_default();
            let selected = if member_models.is_empty() {
                group_models
            } else {
                member_models
            };
            for entry in selected {
                match entries
                    .iter_mut()
                    .find(|existing| existing.vendor_code == entry.vendor_code)
                {
                    Some(existing) => {
                        if existing.covers_whole_vendor() {
                            continue;
                        }
                        if entry.covers_whole_vendor() {
                            existing.models.clear();
                        } else {
                            for model in entry.models {
                                if !existing.lists_model(&model) {
                                    existing.models.push(model);
                                }
                            }
                        }
                    }
                    None => entries.push(entry),
                }
            }
        }
        Ok(models)
    }

    async fn load_supplier_access(
        &self,
        subject: AppModelProviderConfigSubject,
    ) -> DomainResult<BTreeMap<i64, SupplierAccess>> {
        let rows = sqlx::query(
            r#"
            SELECT scope_id, effect, vendor_code, model_pattern
            FROM ai_model_access_policy
            WHERE tenant_id = $1
              AND organization_id = $2
              AND scope_type = 'supplier'
              AND status = 1
              AND deleted_at IS NULL
            ORDER BY scope_id ASC, priority ASC, id ASC
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .fetch_all(&self.pool)
        .await
        .map_err(|error| {
            DomainError::new(format!(
                "model provider access rules could not be read: {error}"
            ))
        })?;
        let mut access: BTreeMap<i64, SupplierAccess> = BTreeMap::new();
        for row in rows {
            let scope_id: i64 = row.try_get("scope_id").map_err(map_row_error)?;
            let effect: String = row.try_get("effect").map_err(map_row_error)?;
            let vendor_code: Option<String> = row.try_get("vendor_code").map_err(map_row_error)?;
            let model_pattern: Option<String> =
                row.try_get("model_pattern").map_err(map_row_error)?;
            let Some(vendor_code) = vendor_code else {
                continue;
            };
            let target = access.entry(scope_id).or_default();
            let list = if effect == "deny" {
                &mut target.deny
            } else {
                &mut target.allow
            };
            push_access_entry(list, &vendor_code, model_pattern.as_deref());
        }
        Ok(access)
    }

    async fn load_updated_at(
        &self,
        subject: AppModelProviderConfigSubject,
    ) -> DomainResult<String> {
        let row = sqlx::query(
            r#"
            SELECT TO_CHAR(MAX(source.updated_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at
            FROM (
                SELECT updated_at FROM ai_upstream_supplier
                 WHERE tenant_id = $1 AND organization_id = $2
                UNION ALL
                SELECT updated_at FROM ai_upstream_account
                 WHERE tenant_id = $1 AND organization_id = $2
                UNION ALL
                SELECT updated_at FROM ai_upstream_account_group
                 WHERE tenant_id = $1 AND organization_id = $2
                UNION ALL
                SELECT updated_at FROM ai_upstream_account_group_member
                 WHERE tenant_id = $1 AND organization_id = $2
                UNION ALL
                SELECT updated_at FROM ai_model_access_policy
                 WHERE tenant_id = $1 AND organization_id = $2
                UNION ALL
                SELECT updated_at FROM ai_model_provider_setting
                 WHERE tenant_id = $1 AND organization_id = $2 AND deleted_at IS NULL
                UNION ALL
                SELECT updated_at FROM ai_model_provider_group_name
                 WHERE tenant_id = $1 AND organization_id = $2 AND deleted_at IS NULL
            ) source
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .fetch_one(&self.pool)
        .await
        .map_err(|error| {
            DomainError::new(format!(
                "model provider updated time could not be read: {error}"
            ))
        })?;
        let updated_at: Option<String> = row.try_get("updated_at").map_err(map_row_error)?;
        Ok(updated_at.unwrap_or_else(current_timestamp_string))
    }

    async fn load_download_strategy(
        &self,
        subject: AppModelProviderConfigSubject,
    ) -> DomainResult<ModelProviderDownloadStrategy> {
        if subject.organization_id <= 0 {
            return Ok(ModelProviderDownloadStrategy::OrganizationPool);
        }
        let value: Option<String> = sqlx::query_scalar(
            r#"
            SELECT download_strategy
            FROM ai_model_provider_setting
            WHERE tenant_id = $1
              AND organization_id = $2
              AND status = 1
              AND deleted_at IS NULL
            LIMIT 1
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .fetch_optional(&self.pool)
        .await
        .map_err(|error| {
            DomainError::new(format!(
                "model provider download strategy could not be read: {error}"
            ))
        })?;
        Ok(value
            .as_deref()
            .and_then(ModelProviderDownloadStrategy::parse)
            .unwrap_or(ModelProviderDownloadStrategy::OrganizationPool))
    }

    async fn load_provider_group_names(
        &self,
        tenant_id: i64,
        organization_id: i64,
    ) -> DomainResult<Vec<AppModelProviderGroupName>> {
        if organization_id <= 0 {
            return Ok(Vec::new());
        }
        let rows = sqlx::query(
            r#"
            SELECT
                provider_key,
                display_name,
                display_name_i18n::text AS display_name_i18n
            FROM ai_model_provider_group_name
            WHERE tenant_id = $1
              AND organization_id = $2
              AND status = 1
              AND deleted_at IS NULL
            ORDER BY provider_key ASC
            "#,
        )
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_all(&self.pool)
        .await
        .map_err(|error| {
            DomainError::new(format!(
                "model provider group names could not be read: {error}"
            ))
        })?;
        rows.into_iter()
            .map(|row| {
                Ok(AppModelProviderGroupName {
                    provider_key: row.try_get("provider_key").map_err(map_row_error)?,
                    display_name: row.try_get("display_name").map_err(map_row_error)?,
                    display_name_i18n: row
                        .try_get::<String, _>("display_name_i18n")
                        .map(|value| parse_i18n_map(&value))
                        .unwrap_or_default(),
                })
            })
            .collect()
    }

    async fn read_setting(
        &self,
        tenant_id: i64,
        organization_id: i64,
    ) -> DomainResult<AppModelProviderSetting> {
        let strategy = self
            .load_download_strategy(AppModelProviderConfigSubject {
                tenant_id,
                organization_id,
                user_id: 0,
                modality: None,
            })
            .await?;
        let groups = self
            .load_provider_group_names(tenant_id, organization_id)
            .await?;
        Ok(AppModelProviderSetting {
            download_strategy: strategy,
            groups,
        })
    }

    fn catalog_model_modalities(&self) -> BTreeMap<String, Vec<SessionAccountGroupModality>> {
        let mut modalities = BTreeMap::new();
        self.catalog.visit_models(None, &mut |model: &AiModel| {
            let serving_modalities = model_modalities(model);
            modalities.insert(
                model_modality_key(&model.vendor_code, &model.model),
                serving_modalities.clone(),
            );
            modalities.insert(
                model_modality_key(&model.vendor_code, &model.catalog_key),
                serving_modalities,
            );
            true
        });
        modalities
    }

    fn catalog_models_for_vendor(
        &self,
        vendor_code: &str,
        modality: Option<SessionAccountGroupModality>,
    ) -> Vec<AppModelProviderModel> {
        let mut models = BTreeMap::new();
        self.catalog
            .visit_models(Some(vendor_code), &mut |model: &AiModel| {
                if modality.is_some_and(|requested| !model_modalities(model).contains(&requested)) {
                    return true;
                }
                insert_model(
                    &mut models,
                    &model.vendor_code,
                    &model.model,
                    Some(&model.display_name),
                );
                true
            });
        models.into_values().collect()
    }

    fn provider_models(
        &self,
        supplier: &SupplierRow,
        group_models: Option<&Vec<ModelListEntry>>,
        supplier_access: Option<&SupplierAccess>,
        catalog_modalities: &BTreeMap<String, Vec<SessionAccountGroupModality>>,
        modality: Option<SessionAccountGroupModality>,
    ) -> Vec<AppModelProviderModel> {
        let vendor_codes: Vec<String> = {
            let mut codes = Vec::new();
            if let Some(vendor) = supplier
                .default_vendor_code
                .as_deref()
                .map(str::trim)
                .filter(|vendor| !vendor.is_empty())
            {
                codes.push(vendor.to_ascii_lowercase());
            }
            for vendor in &supplier.supported_vendor_codes {
                let vendor = vendor.trim().to_ascii_lowercase();
                if !vendor.is_empty() && !codes.contains(&vendor) {
                    codes.push(vendor);
                }
            }
            if codes.is_empty() {
                codes.push(supplier.supplier_code.to_ascii_lowercase());
            }
            codes
        };
        let mut entries = supplier_access
            .map(|access| access.allow.clone())
            .unwrap_or_default();
        if entries.is_empty() {
            entries = group_models.cloned().unwrap_or_default();
        }
        if entries.is_empty() {
            entries = vendor_codes
                .iter()
                .map(|vendor_code| ModelListEntry {
                    vendor_code: vendor_code.clone(),
                    models: Vec::new(),
                })
                .collect();
        }
        let mut models: BTreeMap<String, AppModelProviderModel> = BTreeMap::new();
        for entry in &entries {
            if entry.vendor_code.is_empty() {
                continue;
            }
            if entry.covers_whole_vendor() {
                for model in self.catalog_models_for_vendor(&entry.vendor_code, modality) {
                    insert_model(
                        &mut models,
                        &model.vendor_code,
                        &model.model_id,
                        Some(&model.name),
                    );
                }
            } else {
                for model_id in &entry.models {
                    if modality.is_some_and(|requested| {
                        !model_matches_modality(
                            &entry.vendor_code,
                            model_id,
                            requested,
                            catalog_modalities,
                        )
                    }) {
                        continue;
                    }
                    insert_model(&mut models, &entry.vendor_code, model_id, None);
                }
            }
        }
        if let Some(access) = supplier_access {
            models.retain(|_, model| {
                !access.deny.iter().any(|deny| {
                    deny.vendor_code.eq_ignore_ascii_case(&model.vendor_code)
                        && (deny.models.is_empty() || deny.lists_model(&model.model_id))
                })
            });
        }
        let mut values: Vec<AppModelProviderModel> = models.into_values().collect();
        if values.len() > MAX_PROVIDER_MODELS {
            values.truncate(MAX_PROVIDER_MODELS);
        }
        values
    }

    async fn load_scope_providers(
        &self,
        subject: AppModelProviderConfigSubject,
    ) -> DomainResult<(Vec<AppModelProvider>, String)> {
        let suppliers = self.load_suppliers(subject).await?;
        let group_models = self.load_group_models(subject).await?;
        let supplier_access = self.load_supplier_access(subject).await?;
        let updated_at = self.load_updated_at(subject).await?;
        let catalog_modalities = self.catalog_model_modalities();
        let mut providers = Vec::with_capacity(suppliers.len());
        for supplier in suppliers {
            let (protocol, api) =
                provider_api_for_supplier(&supplier.protocol_code, &supplier.protocols_json);
            let models = self.provider_models(
                &supplier,
                group_models.get(&supplier.id),
                supplier_access.get(&supplier.id),
                &catalog_modalities,
                subject.modality,
            );
            let provider_code = supplier.supplier_code.trim().to_owned();
            let provider = if provider_code.is_empty() {
                format!("upstream-{}", supplier.id)
            } else {
                provider_code.clone()
            };
            providers.push(AppModelProvider {
                provider,
                provider_code,
                display_name: supplier.display_name,
                display_name_i18n: supplier.display_name_i18n,
                supplier_type: supplier.supplier_type,
                protocol,
                api,
                sort_order: supplier.sort_order,
                upstream_id: supplier.id.to_string(),
                api_key: String::new(),
                models,
            });
        }
        Ok((providers, updated_at))
    }
}

fn map_row_error(error: sqlx::Error) -> DomainError {
    DomainError::new(format!(
        "model provider configuration row is invalid: {error}"
    ))
}

impl AppModelProviderConfigStore for PostgresAppModelProviderConfigStore {
    fn load_model_provider_config<'a>(
        &'a self,
        subject: AppModelProviderConfigSubject,
    ) -> AppModelProviderConfigFuture<'a, AppModelProviderConfig> {
        Box::pin(async move {
            if subject.organization_id > 0 && subject.user_id <= 0 {
                return Err(DomainError::new(
                    "organization model provider configuration requires an authenticated organization member",
                ));
            }
            let (mut providers, mut updated_at) = self.load_scope_providers(subject).await?;
            // Enterprise subscription profile: an ORGANIZATION login sees its
            // own enabled providers with the verified tenant's unified
            // (`organization_id = 0`) provider configuration as the base tier.
            // An organization row with the same provider code overrides the
            // tenant row; routing/billing/usage remain organization-scoped.
            if subject.organization_id > 0 {
                let (tenant_providers, tenant_updated_at) = self
                    .load_scope_providers(AppModelProviderConfigSubject {
                        tenant_id: subject.tenant_id,
                        organization_id: 0,
                        user_id: subject.user_id,
                        modality: subject.modality,
                    })
                    .await?;
                let mut merged: BTreeMap<String, AppModelProvider> = tenant_providers
                    .into_iter()
                    .map(|provider| (provider.provider.clone(), provider))
                    .collect();
                for provider in providers {
                    merged.insert(provider.provider.clone(), provider);
                }
                providers = merged.into_values().collect();
                providers.sort_by(|left, right| {
                    left.sort_order
                        .cmp(&right.sort_order)
                        .then_with(|| left.provider.cmp(&right.provider))
                });
                if providers.len() > MAX_PROVIDERS {
                    providers.truncate(MAX_PROVIDERS);
                }
                if tenant_updated_at > updated_at {
                    updated_at = tenant_updated_at;
                }
            }
            providers.retain(|provider| !provider.models.is_empty());
            if subject.organization_id > 0 {
                let strategy = self.load_download_strategy(subject).await?;
                let group_names = self
                    .load_provider_group_names(subject.tenant_id, subject.organization_id)
                    .await?;
                let group_overrides: BTreeMap<String, AppModelProviderGroupName> = group_names
                    .into_iter()
                    .map(|group| {
                        (
                            normalize_provider_key(&group.provider_key),
                            group,
                        )
                    })
                    .collect();
                match strategy {
                    ModelProviderDownloadStrategy::OrganizationPool => {
                        if !providers.is_empty() {
                            let mut models: BTreeMap<String, AppModelProviderModel> =
                                BTreeMap::new();
                            for provider in &providers {
                                for model in &provider.models {
                                    models
                                        .entry(model.id.clone())
                                        .or_insert_with(|| model.clone());
                                }
                            }
                            let api_key = self
                                .api_keys
                                .ensure_key(
                                    subject.tenant_id,
                                    subject.organization_id,
                                    subject.user_id,
                                    0,
                                )
                                .await?;
                            let (display_name, display_name_i18n) = group_overrides
                                .get(ORGANIZATION_POOL_PROVIDER_KEY)
                                .map(|group| {
                                    (
                                        group.display_name.clone(),
                                        group.display_name_i18n.clone(),
                                    )
                                })
                                .unwrap_or_else(|| {
                                    (
                                        DEFAULT_POOL_DISPLAY_NAME.to_owned(),
                                        default_pool_display_name_i18n(),
                                    )
                                });
                            let organization_key = subject.organization_id.to_string();
                            providers = vec![AppModelProvider {
                                provider: organization_key.clone(),
                                provider_code: organization_key,
                                display_name,
                                display_name_i18n,
                                supplier_type: "relay".to_owned(),
                                protocol: "openai_chat_completions".to_owned(),
                                api: "openai-completions".to_owned(),
                                sort_order: 0,
                                upstream_id: "0".to_owned(),
                                api_key,
                                models: models.into_values().collect(),
                            }];
                        }
                    }
                    ModelProviderDownloadStrategy::PerUpstream => {
                        for provider in &mut providers {
                            if let Some(group) =
                                group_overrides.get(&normalize_provider_key(&provider.provider_code))
                            {
                                provider.display_name = group.display_name.clone();
                                provider.display_name_i18n = group.display_name_i18n.clone();
                            }
                            let upstream_id = provider
                                .upstream_id
                                .trim()
                                .parse::<i64>()
                                .map_err(|_| {
                                    DomainError::new(
                                        "model provider upstream id is not a decimal integer",
                                    )
                                })?;
                            provider.api_key = self
                                .api_keys
                                .ensure_key(
                                    subject.tenant_id,
                                    subject.organization_id,
                                    subject.user_id,
                                    upstream_id,
                                )
                                .await?;
                        }
                    }
                }
            }
            let modality_key = subject
                .modality
                .map(SessionAccountGroupModality::wire_modality)
                .unwrap_or("all");
            let version_payload =
                serde_json::to_vec(&(modality_key, &providers)).map_err(|error| {
                    DomainError::new(format!(
                        "model provider configuration could not be serialized: {error}"
                    ))
                })?;
            let version = sha256_hash(&version_payload);
            Ok(AppModelProviderConfig {
                schema_version: PROVIDER_CONFIG_SCHEMA_VERSION.to_owned(),
                version,
                updated_at,
                providers,
            })
        })
    }
}

impl AppModelProviderSettingStore for PostgresAppModelProviderConfigStore {
    fn load_setting<'a>(
        &'a self,
        subject: AppModelProviderSettingSubject,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting> {
        Box::pin(async move {
            if subject.tenant_id <= 0 || subject.organization_id <= 0 {
                return Err(DomainError::new(
                    "model provider setting requires an organization scope",
                ));
            }
            self.read_setting(subject.tenant_id, subject.organization_id)
                .await
        })
    }

    fn update_setting<'a>(
        &'a self,
        subject: AppModelProviderSettingSubject,
        strategy: ModelProviderDownloadStrategy,
        groups: Option<Vec<AppModelProviderGroupName>>,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting> {
        Box::pin(async move {
            if subject.tenant_id <= 0 || subject.organization_id <= 0 {
                return Err(DomainError::new(
                    "model provider setting requires an organization scope",
                ));
            }
            let uuid_generator = OsApiKeySecretGenerator;
            let mut transaction = self.pool.begin().await.map_err(|error| {
                DomainError::new(format!(
                    "model provider setting transaction could not start: {error}"
                ))
            })?;
            let id = next_cloud_runtime_id("model provider setting update")?;
            let uuid = uuid_generator.generate_entity_uuid()?;
            sqlx::query(
                r#"
                INSERT INTO ai_model_provider_setting
                    (id, uuid, tenant_id, organization_id, data_scope, status, download_strategy)
                VALUES
                    ($1, $2, $3, $4, 0, 1, $5)
                ON CONFLICT (tenant_id, organization_id) WHERE deleted_at IS NULL
                DO UPDATE SET
                    download_strategy = EXCLUDED.download_strategy,
                    updated_at = CURRENT_TIMESTAMP,
                    version = ai_model_provider_setting.version + 1
                "#,
            )
            .bind(id)
            .bind(format!("mps-{uuid}"))
            .bind(subject.tenant_id)
            .bind(subject.organization_id)
            .bind(strategy.as_str())
            .execute(&mut *transaction)
            .await
            .map_err(|error| {
                DomainError::new(format!(
                    "model provider setting could not be saved: {error}"
                ))
            })?;
            if let Some(groups) = groups {
                let normalized_groups: Vec<AppModelProviderGroupName> = groups
                    .into_iter()
                    .map(|group| AppModelProviderGroupName {
                        provider_key: normalize_provider_key(&group.provider_key),
                        display_name: group.display_name.trim().to_owned(),
                        display_name_i18n: group.display_name_i18n,
                    })
                    .collect();
                let keys: Vec<String> = normalized_groups
                    .iter()
                    .map(|group| group.provider_key.clone())
                    .collect();
                sqlx::query(
                    r#"
                    UPDATE ai_model_provider_group_name
                    SET status = 0,
                        deleted_at = CURRENT_TIMESTAMP,
                        deleted_by = $3,
                        updated_at = CURRENT_TIMESTAMP,
                        version = version + 1
                    WHERE tenant_id = $1
                      AND organization_id = $2
                      AND deleted_at IS NULL
                      AND NOT (provider_key = ANY($4::text[]))
                    "#,
                )
                .bind(subject.tenant_id)
                .bind(subject.organization_id)
                .bind(subject.user_id)
                .bind(&keys)
                .execute(&mut *transaction)
                .await
                .map_err(|error| {
                    DomainError::new(format!(
                        "model provider group names could not be removed: {error}"
                    ))
                })?;
                for group in normalized_groups {
                    if group.provider_key.is_empty() || group.display_name.is_empty() {
                        return Err(DomainError::new(
                            "model provider group name requires a provider key and display name",
                        ));
                    }
                    let group_id = next_cloud_runtime_id("model provider group name update")?;
                    let group_uuid = uuid_generator.generate_entity_uuid()?;
                    let display_name_i18n =
                        serde_json::to_string(&group.display_name_i18n).map_err(|error| {
                            DomainError::new(format!(
                                "model provider group localized names could not be serialized: {error}"
                            ))
                        })?;
                    sqlx::query(
                        r#"
                        INSERT INTO ai_model_provider_group_name
                            (id, uuid, tenant_id, organization_id, data_scope, status,
                             provider_key, display_name, display_name_i18n)
                        VALUES
                            ($1, $2, $3, $4, 0, 1, $5, $6, $7::jsonb)
                        ON CONFLICT (tenant_id, organization_id, provider_key)
                            WHERE deleted_at IS NULL
                        DO UPDATE SET
                            display_name = EXCLUDED.display_name,
                            display_name_i18n = EXCLUDED.display_name_i18n,
                            status = 1,
                            updated_at = CURRENT_TIMESTAMP,
                            version = ai_model_provider_group_name.version + 1
                        "#,
                    )
                    .bind(group_id)
                    .bind(format!("mpg-{group_uuid}"))
                    .bind(subject.tenant_id)
                    .bind(subject.organization_id)
                    .bind(&group.provider_key)
                    .bind(&group.display_name)
                    .bind(display_name_i18n)
                    .execute(&mut *transaction)
                    .await
                    .map_err(|error| {
                        DomainError::new(format!(
                            "model provider group name could not be saved: {error}"
                        ))
                    })?;
                }
            }
            transaction.commit().await.map_err(|error| {
                DomainError::new(format!(
                    "model provider setting transaction could not commit: {error}"
                ))
            })?;
            self.read_setting(subject.tenant_id, subject.organization_id)
                .await
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn modality_filter_keeps_only_models_that_serve_the_requested_surface() {
        let catalog = BTreeMap::from([
            (
                "deepseek/deepseek-flash".to_owned(),
                vec![SessionAccountGroupModality::Llm],
            ),
            (
                "zhipu/glm-image".to_owned(),
                vec![SessionAccountGroupModality::Image],
            ),
        ]);

        assert!(model_matches_modality(
            "deepseek",
            "deepseek-flash",
            SessionAccountGroupModality::Llm,
            &catalog,
        ));
        assert!(!model_matches_modality(
            "zhipu",
            "glm-image",
            SessionAccountGroupModality::Llm,
            &catalog,
        ));
        assert!(model_matches_modality(
            "zhipu",
            "glm-image",
            SessionAccountGroupModality::Image,
            &catalog,
        ));
        assert!(model_matches_modality(
            "vendor",
            "new-model",
            SessionAccountGroupModality::Llm,
            &catalog,
        ));
    }
}
