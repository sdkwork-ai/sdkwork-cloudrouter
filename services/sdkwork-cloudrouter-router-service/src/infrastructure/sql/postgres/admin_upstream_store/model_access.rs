//! Model access policy persistence backed by the unified `ai_model_access_policy`
//! table (scope_type ∈ supplier | account_group; effect ∈ allow | deny).
//!
//! Legacy columnar model blacklist/whitelist storage on the supplier / account
//! group tables has been replaced by this single table. An `AdminUpstreamModelListEntry`
//! blacklist entry becomes one `deny` row per vendor/model; a whitelist entry becomes
//! one `allow` row. At read time the rows are aggregated back into the blacklist /
//! whitelist lists the routing filter consumes (deny → blacklist, allow → whitelist),
//! preserving the existing filter semantics while making the storage authoritative.

use sqlx::{Postgres, Transaction};

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{AdminUpstreamModelListEntry, AdminUpstreamSubject};

use super::shared::{column, generated_uuid, store_error, DEFAULT_DATA_SCOPE};

/// Number of individual policy rows allowed per scope (protects against
/// unbounded vendor×model expansion).
pub(super) const MAX_MODEL_ACCESS_ROWS: usize = 500;

fn scope_key(scope_type: &str, scope_id: i64, scope_code: Option<&str>) -> String {
    format!("{scope_type}:{scope_id}:{}", scope_code.unwrap_or(""))
}

/// Replaces the entire model-access rule set for one scope in a transaction:
/// soft-deletes existing rows and inserts the blacklist (deny) + whitelist
/// (allow) rows derived from the admin lists. Returns the number of inserted rows.
pub(super) async fn replace_scope_model_access(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    requested_at: &str,
    scope_type: &str,
    scope_id: i64,
    scope_code: Option<&str>,
    blacklist: &[AdminUpstreamModelListEntry],
    whitelist: &[AdminUpstreamModelListEntry],
) -> DomainResult<usize> {
    let mut rows = Vec::new();
    expand_entries(&mut rows, "deny", blacklist);
    expand_entries(&mut rows, "allow", whitelist);
    if rows.len() > MAX_MODEL_ACCESS_ROWS {
        return Err(DomainError::new(format!(
            "model access rules for scope {} exceed the {MAX_MODEL_ACCESS_ROWS} row limit",
            scope_key(scope_type, scope_id, scope_code)
        )));
    }

    // Soft-delete the previous rule set (keeps audit history). The active_unique
    // policy makes the natural-key unique indexes partial (`deleted_at IS NULL`),
    // so unchanged rules can be re-inserted after the old set is retired.
    sqlx::query(
        r#"
        UPDATE ai_model_access_policy
        SET deleted_at = $4::timestamptz, deleted_by = $5, updated_at = $4::timestamptz
        WHERE tenant_id = $1 AND organization_id = $2
          AND scope_type = $3 AND scope_id = $6
          AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(scope_type)
    .bind(requested_at)
    .bind(subject.operator_id)
    .bind(scope_id)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to retire model access rules", error))?;

    for (index, (effect, vendor_code, model_pattern)) in rows.iter().enumerate() {
        let policy_id = next_cloud_runtime_id("model access policy")?;
        sqlx::query(
            r#"
            INSERT INTO ai_model_access_policy (
                id, uuid, tenant_id, organization_id, data_scope, status,
                created_at, updated_at, version, metadata,
                scope_type, scope_id, scope_code, effect,
                vendor_code, model_pattern, priority, description
            ) VALUES (
                $1, $2, $3, $4, $5, 1,
                $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
                $7, $8, $9, $10,
                $11, $12, $13, $14
            )
            "#,
        )
        .bind(policy_id)
        .bind(generated_uuid())
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(DEFAULT_DATA_SCOPE)
        .bind(requested_at)
        .bind(scope_type)
        .bind(scope_id)
        .bind(scope_code)
        .bind(effect)
        .bind(vendor_code)
        .bind(model_pattern)
        .bind((index as i32) + 1)
        .bind(format!(
            "{} model access rule for {scope_type} {}",
            effect, scope_id
        ))
        .execute(&mut **tx)
        .await
        .map_err(|error| store_error("failed to insert model access rule", error))?;
    }
    Ok(rows.len())
}

/// Canonicalizes the vendor/model list entries to the same set semantics the
/// router uses: vendor codes are lowercase, duplicate vendor rows are merged,
/// and model names are trimmed and deduplicated case-insensitively (first
/// spelling kept). An entry with no models is a whole-vendor declaration and
/// wins over a narrower entry for the same vendor.
pub(super) fn canonical_entries(
    entries: &[AdminUpstreamModelListEntry],
) -> Vec<(String, Vec<String>)> {
    let mut canonical: Vec<(String, Vec<String>)> = Vec::new();
    for entry in entries {
        let vendor_code = entry.vendor_code.trim().to_ascii_lowercase();
        if vendor_code.is_empty() {
            continue;
        }
        let whole_vendor = entry.models.is_empty();
        let models = entry
            .models
            .iter()
            .map(|model| model.trim())
            .filter(|model| !model.is_empty())
            .fold(Vec::new(), |mut models, model| {
                if !models
                    .iter()
                    .any(|existing: &String| existing.eq_ignore_ascii_case(model))
                {
                    models.push(model.to_owned());
                }
                models
            });
        match canonical
            .iter_mut()
            .find(|(existing, _)| *existing == vendor_code)
        {
            Some((_, existing)) => {
                if whole_vendor {
                    existing.clear();
                } else if !existing.is_empty() {
                    for model in models {
                        if !existing
                            .iter()
                            .any(|current| current.eq_ignore_ascii_case(&model))
                        {
                            existing.push(model);
                        }
                    }
                }
            }
            None => canonical.push((
                vendor_code,
                if whole_vendor { Vec::new() } else { models },
            )),
        }
    }
    canonical
}

/// Expands vendor/model list entries into individual (effect, vendor, model)
/// rows. An empty model list means every model of the vendor → one row with
/// NULL pattern.
fn expand_entries(
    rows: &mut Vec<(&'static str, Option<String>, Option<String>)>,
    effect: &'static str,
    entries: &[AdminUpstreamModelListEntry],
) {
    for (vendor_code, models) in canonical_entries(entries) {
        if models.is_empty() {
            rows.push((effect, Some(vendor_code), None));
            continue;
        }
        for model in models {
            rows.push((effect, Some(vendor_code.clone()), Some(model)));
        }
    }
}

/// Loads the model access rules of a scope and aggregates them back into the
/// blacklist / whitelist lists the routing filter consumes. Empty rules → `None`.
pub(super) async fn load_scope_model_access(
    pool: &sqlx::PgPool,
    subject: &AdminUpstreamSubject,
    scope_type: &str,
    scope_id: i64,
) -> DomainResult<
    Option<(
        Vec<AdminUpstreamModelListEntry>,
        Vec<AdminUpstreamModelListEntry>,
    )>,
> {
    let rows = sqlx::query(
        r#"
        SELECT scope_type, scope_id, scope_code, effect,
               vendor_code, model_pattern, priority, status
        FROM ai_model_access_policy
        WHERE tenant_id = $1 AND organization_id = $2
          AND scope_type = $3 AND scope_id = $4
          AND status = 1 AND deleted_at IS NULL
        ORDER BY priority ASC, id ASC
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(scope_type)
    .bind(scope_id)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to load model access rules", error))?;

    let mut blacklist: Vec<AdminUpstreamModelListEntry> = Vec::new();
    let mut whitelist: Vec<AdminUpstreamModelListEntry> = Vec::new();
    for row in rows {
        let effect: String = column(&row, "effect", "failed to map model access effect")?;
        let vendor_code: Option<String> =
            column(&row, "vendor_code", "failed to map model access vendor")?;
        let model_pattern: Option<String> =
            column(&row, "model_pattern", "failed to map model access pattern")?;
        let Some(vendor_code) = vendor_code else {
            continue;
        };
        let target = if effect == "deny" {
            &mut blacklist
        } else {
            &mut whitelist
        };
        push_aggregated(target, vendor_code, model_pattern);
    }
    if blacklist.is_empty() && whitelist.is_empty() {
        return Ok(None);
    }
    Ok(Some((blacklist, whitelist)))
}

fn push_aggregated(
    target: &mut Vec<AdminUpstreamModelListEntry>,
    vendor_code: String,
    model_pattern: Option<String>,
) {
    let vendor_code = vendor_code.trim().to_ascii_lowercase();
    if vendor_code.is_empty() {
        return;
    }
    let Some(entry) = target
        .iter_mut()
        .find(|entry| entry.vendor_code.eq_ignore_ascii_case(&vendor_code))
    else {
        let models = model_pattern
            .as_deref()
            .map(str::trim)
            .filter(|model| !model.is_empty())
            .map(|model| vec![model.to_owned()])
            .unwrap_or_default();
        target.push(AdminUpstreamModelListEntry {
            vendor_code,
            models,
        });
        return;
    };
    entry.vendor_code = vendor_code;
    let Some(model) = model_pattern
        .as_deref()
        .map(str::trim)
        .filter(|model| !model.is_empty())
    else {
        // NULL pattern = every model of the vendor → empty models list entry.
        entry.models.clear();
        return;
    };
    if entry.models.is_empty()
        || entry
            .models
            .iter()
            .any(|existing| existing.eq_ignore_ascii_case(model))
    {
        return;
    }
    entry.models.push(model.to_owned());
}

/// Loads model access rules for many scopes of one `scope_type` in a single
/// query and aggregates them per scope id. List pages use this instead of one
/// query per row (N+1). Scopes without rules are absent from the map.
pub(super) async fn load_scope_model_access_batch(
    pool: &sqlx::PgPool,
    subject: &AdminUpstreamSubject,
    scope_type: &str,
    scope_ids: &[i64],
) -> DomainResult<
    std::collections::HashMap<
        i64,
        (
            Vec<AdminUpstreamModelListEntry>,
            Vec<AdminUpstreamModelListEntry>,
        ),
    >,
> {
    if scope_ids.is_empty() {
        return Ok(Default::default());
    }
    let rows = sqlx::query(
        r#"
        SELECT scope_id, effect, vendor_code, model_pattern
        FROM ai_model_access_policy
        WHERE tenant_id = $1 AND organization_id = $2
          AND scope_type = $3 AND scope_id = ANY($4)
          AND status = 1 AND deleted_at IS NULL
        ORDER BY scope_id, priority ASC, id ASC
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(scope_type)
    .bind(scope_ids)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to load model access rules", error))?;

    let mut pages: std::collections::HashMap<
        i64,
        (
            Vec<AdminUpstreamModelListEntry>,
            Vec<AdminUpstreamModelListEntry>,
        ),
    > = Default::default();
    for row in rows {
        let scope_id: i64 = column(&row, "scope_id", "failed to map model access scope")?;
        let effect: String = column(&row, "effect", "failed to map model access effect")?;
        let vendor_code: Option<String> =
            column(&row, "vendor_code", "failed to map model access vendor")?;
        let model_pattern: Option<String> =
            column(&row, "model_pattern", "failed to map model access pattern")?;
        let Some(vendor_code) = vendor_code else {
            continue;
        };
        let (blacklist, whitelist) = pages.entry(scope_id).or_default();
        let target = if effect == "deny" {
            blacklist
        } else {
            whitelist
        };
        push_aggregated(target, vendor_code, model_pattern);
    }
    Ok(pages)
}

/// Transaction-scoped variant of [`load_scope_model_access`] used while reloading
/// an entity inside its own save transaction.
pub(super) async fn load_scope_model_access_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    scope_type: &str,
    scope_id: i64,
) -> DomainResult<
    Option<(
        Vec<AdminUpstreamModelListEntry>,
        Vec<AdminUpstreamModelListEntry>,
    )>,
> {
    let rows = sqlx::query(
        r#"
        SELECT scope_type, scope_id, scope_code, effect,
               vendor_code, model_pattern, priority, status
        FROM ai_model_access_policy
        WHERE tenant_id = $1 AND organization_id = $2
          AND scope_type = $3 AND scope_id = $4
          AND status = 1 AND deleted_at IS NULL
        ORDER BY priority ASC, id ASC
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(scope_type)
    .bind(scope_id)
    .fetch_all(&mut **tx)
    .await
    .map_err(|error| store_error("failed to load model access rules", error))?;

    let mut blacklist: Vec<AdminUpstreamModelListEntry> = Vec::new();
    let mut whitelist: Vec<AdminUpstreamModelListEntry> = Vec::new();
    for row in rows {
        let effect: String = column(&row, "effect", "failed to map model access effect")?;
        let vendor_code: Option<String> =
            column(&row, "vendor_code", "failed to map model access vendor")?;
        let model_pattern: Option<String> =
            column(&row, "model_pattern", "failed to map model access pattern")?;
        let Some(vendor_code) = vendor_code else {
            continue;
        };
        let target = if effect == "deny" {
            &mut blacklist
        } else {
            &mut whitelist
        };
        push_aggregated(target, vendor_code, model_pattern);
    }
    if blacklist.is_empty() && whitelist.is_empty() {
        return Ok(None);
    }
    Ok(Some((blacklist, whitelist)))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(vendor: &str, models: &[&str]) -> AdminUpstreamModelListEntry {
        AdminUpstreamModelListEntry {
            vendor_code: vendor.to_owned(),
            models: models.iter().map(|model| (*model).to_owned()).collect(),
        }
    }

    #[test]
    fn expanded_rules_normalize_vendor_and_dedupe_models_case_insensitively() {
        let mut rows = Vec::new();
        expand_entries(
            &mut rows,
            "allow",
            &[
                entry("DeepSeek", &["deepseek-flash", "DeepSeek-Flash"]),
                entry("deepseek", &["DEEPSEEK-FLASH", "deepseek-chat"]),
            ],
        );
        assert_eq!(
            rows,
            vec![
                ("allow", Some("deepseek".to_owned()), Some("deepseek-flash".to_owned())),
                ("allow", Some("deepseek".to_owned()), Some("deepseek-chat".to_owned())),
            ]
        );
    }

    #[test]
    fn whole_vendor_declaration_wins_over_a_narrower_duplicate() {
        let mut rows = Vec::new();
        expand_entries(
            &mut rows,
            "deny",
            &[entry("openai", &["gpt-4o"]), entry("OpenAI", &[])],
        );
        assert_eq!(rows, vec![("deny", Some("openai".to_owned()), None)]);
    }

    #[test]
    fn loaded_rules_merge_duplicate_vendor_case_and_keep_whole_vendor() {
        let mut target = Vec::new();
        push_aggregated(&mut target, "OpenAI".to_owned(), None);
        push_aggregated(&mut target, "openai".to_owned(), Some("GPT-4O".to_owned()));
        assert_eq!(
            target,
            vec![AdminUpstreamModelListEntry {
                vendor_code: "openai".to_owned(),
                models: Vec::new(),
            }]
        );

        let mut target = Vec::new();
        push_aggregated(&mut target, "openai".to_owned(), Some("gpt-4o".to_owned()));
        push_aggregated(&mut target, "OpenAI".to_owned(), Some("GPT-4O".to_owned()));
        assert_eq!(
            target,
            vec![AdminUpstreamModelListEntry {
                vendor_code: "openai".to_owned(),
                models: vec!["gpt-4o".to_owned()],
            }]
        );
    }
}
