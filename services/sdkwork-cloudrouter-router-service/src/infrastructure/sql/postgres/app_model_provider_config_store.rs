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

use crate::domain::{AiModel, DomainError, DomainResult};
use crate::ports::{
    AppModelProvider, AppModelProviderConfig, AppModelProviderConfigFuture,
    AppModelProviderConfigStore, AppModelProviderConfigSubject, AppModelProviderModel,
    UpstreamAccountRouteCatalog,
};
use sdkwork_utils_rust::datetime::current_timestamp_string;
use sdkwork_utils_rust::sha256_hash;

const PROVIDER_CONFIG_SCHEMA_VERSION: &str = "1.0.0";
const MAX_PROVIDERS: usize = 64;
const MAX_PROVIDER_MODELS: usize = 1_000;

pub struct PostgresAppModelProviderConfigStore {
    catalog: Arc<dyn UpstreamAccountRouteCatalog + Send + Sync>,
    pool: PgPool,
}

impl PostgresAppModelProviderConfigStore {
    pub fn new<C>(catalog: Arc<C>, pool: PgPool) -> Self
    where
        C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
    {
        Self { catalog, pool }
    }
}

struct SupplierRow {
    id: i64,
    supplier_code: String,
    display_name: String,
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
            WHERE group_row.tenant_id = $1
              AND group_row.organization_id = $2
              AND group_row.status = 1
              AND group_row.deleted_at IS NULL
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

    fn catalog_models_for_vendor(&self, vendor_code: &str) -> Vec<AppModelProviderModel> {
        let mut models = BTreeMap::new();
        self.catalog
            .visit_models(Some(vendor_code), &mut |model: &AiModel| {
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
                for model in self.catalog_models_for_vendor(&entry.vendor_code) {
                    insert_model(
                        &mut models,
                        &model.vendor_code,
                        &model.model_id,
                        Some(&model.name),
                    );
                }
            } else {
                for model_id in &entry.models {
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
            let suppliers = self.load_suppliers(subject).await?;
            let group_models = self.load_group_models(subject).await?;
            let supplier_access = self.load_supplier_access(subject).await?;
            let updated_at = self.load_updated_at(subject).await?;
            let mut providers = Vec::with_capacity(suppliers.len());
            for supplier in suppliers {
                let (protocol, api) =
                    provider_api_for_supplier(&supplier.protocol_code, &supplier.protocols_json);
                let models = self.provider_models(
                    &supplier,
                    group_models.get(&supplier.id),
                    supplier_access.get(&supplier.id),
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
                    supplier_type: supplier.supplier_type,
                    protocol,
                    api,
                    sort_order: supplier.sort_order,
                    models,
                });
            }
            let providers_json = serde_json::to_vec(&providers).map_err(|error| {
                DomainError::new(format!(
                    "model provider configuration could not be serialized: {error}"
                ))
            })?;
            let version = sha256_hash(&providers_json);
            Ok(AppModelProviderConfig {
                schema_version: PROVIDER_CONFIG_SCHEMA_VERSION.to_owned(),
                version,
                updated_at,
                providers,
            })
        })
    }
}
