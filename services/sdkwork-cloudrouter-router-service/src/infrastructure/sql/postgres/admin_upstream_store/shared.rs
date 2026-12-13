use std::collections::HashSet;

use sqlx::postgres::PgRow;
use sqlx::{Decode, Postgres, Row, Type};

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::routing_config_change::{
    record_postgres_ai_routing_config_change, AiRoutingConfigChange,
};
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    AdminLlmProtocolConfig, AdminUpstreamResourceInput, AdminUpstreamResourceItem,
    AdminUpstreamSubject,
};

pub(super) const DEFAULT_DATA_SCOPE: i32 = 1;
pub(super) const MAX_NESTED_ITEMS: usize = 100;

/** 供应商/账号协议配置 JSONB 字符串 → 协议配置列表（结构一致：[{protocolCode, baseUrl}]） */
pub(super) fn parse_protocols(
    value: serde_json::Value,
) -> DomainResult<Vec<AdminLlmProtocolConfig>> {
    serde_json::from_value(value)
        .map_err(|error| DomainError::new(format!("failed to parse upstream protocols: {error}")))
}

/** 供应商支持厂商声明 JSONB 数组 → 厂商编码列表（规范化：去空、去重、保序） */
pub(super) fn parse_vendor_codes(value: serde_json::Value) -> DomainResult<Vec<String>> {
    let items: Vec<String> = serde_json::from_value(value).map_err(|error| {
        DomainError::new(format!("failed to parse upstream supported vendor codes: {error}"))
    })?;
    let mut codes: Vec<String> = Vec::with_capacity(items.len());
    for item in items {
        let code = item.trim().to_ascii_lowercase();
        if !code.is_empty() && !codes.contains(&code) {
            codes.push(code);
        }
    }
    Ok(codes)
}

pub(super) fn store_error(context: &str, error: sqlx::Error) -> DomainError {
    redacted_store_error(context, error)
}

/// Explicit opt-in for loopback `http://` upstream Base URLs (local/dev only).
///
/// A gateway that fronts a provider on the same machine (vLLM, Ollama, a local
/// LiteLLM, the e2e mock provider) needs `http://127.0.0.1:<port>`. The default
/// write-time policy rejects every cleartext URL; this switch narrows that
/// rejection to *non-loopback* cleartext targets only, so a public or internal
/// `http://` URL is still refused. Dispatch keeps its own boundary.
pub(super) const ENV_ALLOW_LOOPBACK_UPSTREAM_BASE_URL: &str =
    "SDKWORK_CLOUDROUTER_UPSTREAM_BASE_URL_ALLOW_LOOPBACK";

/// Holds a stored upstream Base URL to the production egress boundary at
/// configuration time.
///
/// An upstream Base URL is a future outbound sink: a credential-bearing,
/// cleartext, or internal-target URL must be rejected when an operator saves
/// it, not discovered when a live request dials it. The runtime applies the
/// same policy again before dispatch
/// (`invocation_dispatcher::validated_provider_uri`), so this only moves the
/// failure to the person who can fix it.
pub(super) fn validate_upstream_base_url(value: &str, field_name: &str) -> DomainResult<()> {
    let allow_loopback = std::env::var(ENV_ALLOW_LOOPBACK_UPSTREAM_BASE_URL)
        .ok()
        .is_some_and(|value| matches!(value.trim(), "1" | "true" | "TRUE" | "yes"));
    validate_upstream_base_url_with_policy(value, field_name, allow_loopback)
}

/// Pure form of [`validate_upstream_base_url`] so the policy matrix is testable
/// without touching process-global environment state.
pub(super) fn validate_upstream_base_url_with_policy(
    value: &str,
    field_name: &str,
    allow_loopback: bool,
) -> DomainResult<()> {
    let value = value.trim();
    if value.is_empty() {
        return Ok(());
    }
    let parsed = sdkwork_cloudrouter_security::validate_outbound_base_url(
        value,
        sdkwork_cloudrouter_security::OutboundTargetPolicy::Production,
    )
    .map(|_| ())
    .map_err(|error| DomainError::new(format!("{field_name} rejected: {error}")));

    if parsed.is_ok() || !allow_loopback {
        return parsed;
    }
    // Only a loopback cleartext target may use the opt-in; every other
    // production violation (userinfo, fragment, query, internal host) still
    // fails here because the development policy repeats those checks.
    let Ok(url) = sdkwork_cloudrouter_security::validate_outbound_base_url(
        value,
        sdkwork_cloudrouter_security::OutboundTargetPolicy::Development,
    ) else {
        return parsed;
    };
    if url.scheme() != "http" {
        return parsed;
    }
    let host = url.host_str().unwrap_or_default();
    let host = host.trim_start_matches('[').trim_end_matches(']');
    let is_loopback = host.eq_ignore_ascii_case("localhost")
        || host
            .parse::<std::net::IpAddr>()
            .map(|address| address.is_loopback())
            .unwrap_or(false);
    if is_loopback {
        Ok(())
    } else {
        parsed
    }
}

pub(super) fn column<T>(row: &PgRow, name: &str, context: &str) -> DomainResult<T>
where
    for<'row> T: Decode<'row, Postgres> + Type<Postgres>,
{
    row.try_get(name)
        .map_err(|error| store_error(context, error))
}

pub(super) fn conflict(message: impl Into<String>) -> DomainError {
    DomainError::conflict(message)
}

pub(super) fn not_found(entity: &str) -> DomainError {
    DomainError::not_found(format!(
        "{entity} was not found in the active organization scope"
    ))
}

pub(super) fn search_pattern(q: Option<&str>) -> Option<String> {
    q.map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|value| {
            let mut escaped = String::with_capacity(value.len() + 2);
            escaped.push('%');
            for character in value.chars() {
                if matches!(character, '%' | '_' | '\\') {
                    escaped.push('\\');
                }
                escaped.push(character);
            }
            escaped.push('%');
            escaped
        })
}

pub(super) fn ensure_bounded_collection<T>(items: &[T], name: &str) -> DomainResult<()> {
    if items.len() > MAX_NESTED_ITEMS {
        return Err(DomainError::new(format!(
            "{name} must contain at most {MAX_NESTED_ITEMS} items"
        )));
    }
    Ok(())
}

pub(super) fn validate_resource_inputs(items: &[AdminUpstreamResourceInput]) -> DomainResult<()> {
    ensure_bounded_collection(items, "resources")?;
    let mut keys = HashSet::with_capacity(items.len());
    for item in items {
        let resource_code = item.resource_code.trim();
        let resource_group_code = item.resource_group_code.trim();
        if resource_code.is_empty() == resource_group_code.is_empty() {
            return Err(DomainError::new(
                "exactly one of resourceCode or resourceGroupCode is required",
            ));
        }
        if !matches!(item.grant_type.as_str(), "allow" | "deny") {
            return Err(DomainError::new("grantType must be allow or deny"));
        }
        if item.priority < 0 {
            return Err(DomainError::new("resource priority must be non-negative"));
        }
        let key = (resource_code.to_owned(), resource_group_code.to_owned());
        if !keys.insert(key) {
            return Err(DomainError::new(
                "resourceCode/resourceGroupCode entries must be unique",
            ));
        }
    }
    Ok(())
}

pub(super) fn map_resource_row(row: PgRow) -> DomainResult<AdminUpstreamResourceItem> {
    // resource_code / resource_group_code are nullable in ai_resource_binding:
    // a binding targets exactly one of a resource or a resource group, so a
    // group-level grant carries only resource_group_code. Coalesce NULL to an
    // empty string to keep the port's AdminUpstreamResourceItem string fields.
    Ok(AdminUpstreamResourceItem {
        id: column(&row, "id", "failed to map upstream resource id")?,
        resource_code: column::<Option<String>>(
            &row,
            "resource_code",
            "failed to map upstream resource resource_code",
        )?
        .unwrap_or_default(),
        resource_group_code: column::<Option<String>>(
            &row,
            "resource_group_code",
            "failed to map upstream resource resource_group_code",
        )?
        .unwrap_or_default(),
        grant_type: column(
            &row,
            "grant_type",
            "failed to map upstream resource grant_type",
        )?,
        priority: column(&row, "priority", "failed to map upstream resource priority")?,
        status: column(&row, "status", "failed to map upstream resource status")?,
    })
}

pub(super) fn generated_uuid() -> String {
    sdkwork_utils_rust::uuid()
}

/// Resource-binding scope that owns a `replace` operation.
#[derive(Clone, Copy)]
pub(super) enum ResourceBindingScope {
    Supplier,
    AccountGroup,
    Account,
}

impl ResourceBindingScope {
    fn as_str(self) -> &'static str {
        match self {
            Self::Supplier => "supplier",
            Self::AccountGroup => "account_group",
            Self::Account => "account",
        }
    }

    fn column(self) -> &'static str {
        match self {
            Self::Supplier => "supplier_id",
            Self::AccountGroup => "account_group_id",
            Self::Account => "account_id",
        }
    }
}

/// Retires every active binding of one scope before a replacement insert.
///
/// `uk_ai_resource_binding_scope_resource` lists nullable scope columns, and
/// PostgreSQL treats NULLs as distinct, so its `ON CONFLICT` arbiter never
/// fires for a supplier/account/account-group row. Relying on the arbiter made
/// every save append a fresh active row instead of replacing the previous one.
/// The caller already holds the owning aggregate row lock, so an explicit
/// retire-then-insert makes the replacement idempotent and bounded.
pub(super) async fn retire_active_resource_bindings(
    tx: &mut sqlx::Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    scope: ResourceBindingScope,
    scope_id: i64,
    requested_at: &str,
) -> DomainResult<()> {
    let sql = format!(
        "UPDATE ai_resource_binding \
         SET deleted_at = $1::timestamptz, deleted_by = $2, status = 0, \
             version = version + 1, updated_at = $1::timestamptz \
         WHERE tenant_id = $3 AND organization_id = $4 AND binding_scope = $5 \
           AND {} = $6 AND deleted_at IS NULL",
        scope.column()
    );
    sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(requested_at)
        .bind(subject.operator_id)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(scope.as_str())
        .bind(scope_id)
        .execute(&mut **tx)
        .await
        .map_err(|error| store_error("failed to retire active resource bindings", error))?;
    Ok(())
}

pub(super) async fn record_routing_change(
    tx: &mut sqlx::Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    requested_at: &str,
    changed_object_type: &str,
    changed_object_id: i64,
    action: &str,
    event_payload: serde_json::Value,
) -> DomainResult<i64> {
    let request_id = generated_uuid();
    record_postgres_ai_routing_config_change(
        tx,
        AiRoutingConfigChange {
            tenant_id: subject.tenant_id,
            organization_id: subject.organization_id,
            operator_id: subject.operator_id,
            request_id: &request_id,
            requested_at,
            changed_object_type,
            changed_object_id,
            action,
            event_payload,
        },
    )
    .await
}

pub(super) fn masked_secret(secret: &str) -> String {
    let characters = secret.chars().collect::<Vec<_>>();
    match characters.len() {
        0..=4 => "****".to_owned(),
        5..=8 => format!("{}****", characters.iter().take(2).collect::<String>()),
        _ => format!(
            "{}****{}",
            characters.iter().take(4).collect::<String>(),
            characters
                .iter()
                .skip(characters.len().saturating_sub(4))
                .collect::<String>()
        ),
    }
}

#[cfg(test)]
mod base_url_validation_tests {
    use super::{validate_upstream_base_url, validate_upstream_base_url_with_policy};

    #[test]
    fn accepts_public_https_upstreams() {
        for value in [
            "https://api.deepseek.com",
            "https://api.deepseek.com/v1",
            "https://api.openai.com/v1",
            "  https://api.moonshot.cn/v1  ",
        ] {
            assert!(
                validate_upstream_base_url(value, "defaultBaseUrl").is_ok(),
                "public https upstream rejected: {value}"
            );
        }
        assert!(validate_upstream_base_url("   ", "defaultBaseUrl").is_ok());
    }

    #[test]
    fn rejects_urls_that_breach_the_egress_boundary() {
        for value in [
            "http://api.deepseek.com/v1",
            "https://user:secret@api.deepseek.com/v1",
            "https://api.deepseek.com/v1?token=abc",
            "https://api.deepseek.com/v1#frag",
            "https://127.0.0.1:8080/v1",
            "https://169.254.169.254/latest/meta-data",
            "http://localhost:11434/v1",
        ] {
            let error = validate_upstream_base_url_with_policy(value, "defaultBaseUrl", false)
                .expect_err("outbound boundary bypass must be rejected");
            assert!(
                error.to_string().contains("defaultBaseUrl rejected"),
                "rejection must name the field: {error}"
            );
        }
    }

    /// A gateway fronting a local provider needs loopback plain HTTP. The
    /// opt-in narrows the policy to loopback only: public cleartext stays
    /// rejected, and every other production violation still fails.
    #[test]
    fn the_loopback_opt_in_allows_only_loopback_plain_http() {
        for accepted in [
            "http://127.0.0.1:8080/v1",
            "http://localhost:11434/v1",
            "http://[::1]:8000/v1",
            "https://api.deepseek.com/v1",
        ] {
            assert!(
                validate_upstream_base_url_with_policy(accepted, "defaultBaseUrl", true).is_ok(),
                "loopback opt-in should accept {accepted}"
            );
        }
        for rejected in [
            "http://api.deepseek.com/v1",
            "http://169.254.169.254/latest/meta-data",
            "https://user:secret@api.deepseek.com/v1",
            "https://api.deepseek.com/v1?token=abc",
            "https://127.0.0.1:8080/v1",
        ] {
            assert!(
                validate_upstream_base_url_with_policy(rejected, "defaultBaseUrl", true).is_err(),
                "loopback opt-in must not accept {rejected}"
            );
        }
    }
}
