use std::sync::Arc;
use std::time::Duration;

use sqlx::{PgPool, Row};

use super::shared::store_error;
use crate::application::{
    protocol_code_from_api_code, resolve_upstream_base_url, UpstreamCredentialSecretCodec,
    UpstreamCredentialSecretContext,
};
use crate::domain::{
    resolve_upstream_runtime_auth_profile, DomainError, DomainResult, ProviderAuthProfile,
    RoutingCapability,
};
use crate::infrastructure::provider::UpstreamProviderEndpoint;
use crate::ports::{
    AccountBaseUrlConfig, AdminLlmProtocolConfig, AdminUpstreamAccountVerificationError,
    AdminUpstreamAccountVerificationFuture, AdminUpstreamAccountVerificationItem,
    AdminUpstreamAccountVerifier, AdminUpstreamModelDiscoveryError,
    AdminUpstreamModelDiscoveryFuture, AdminUpstreamModelDiscoveryItem,
    DiscoverAdminUpstreamModelsCommand, LlmProtocolCode, VerifyAdminUpstreamAccountCommand,
};

const HEALTHY: i32 = 1;
const UNHEALTHY: i32 = 2;

#[derive(Clone)]
pub struct PostgresAdminUpstreamAccountVerifier {
    pool: PgPool,
    secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
}

impl std::fmt::Debug for PostgresAdminUpstreamAccountVerifier {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("PostgresAdminUpstreamAccountVerifier")
            .field("pool", &self.pool)
            .field("secret_codec", &"[configured]")
            .finish()
    }
}

impl PostgresAdminUpstreamAccountVerifier {
    pub fn new(
        pool: PgPool,
        secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
    ) -> Self {
        Self { pool, secret_codec }
    }
}

impl AdminUpstreamAccountVerifier for PostgresAdminUpstreamAccountVerifier {
    fn verify_account<'a>(
        &'a self,
        command: VerifyAdminUpstreamAccountCommand,
    ) -> AdminUpstreamAccountVerificationFuture<'a> {
        Box::pin(
            async move { verify_account(&self.pool, self.secret_codec.as_ref(), command).await },
        )
    }

    fn discover_models<'a>(
        &'a self,
        command: DiscoverAdminUpstreamModelsCommand,
    ) -> AdminUpstreamModelDiscoveryFuture<'a> {
        Box::pin(
            async move { discover_models(&self.pool, self.secret_codec.as_ref(), command).await },
        )
    }
}

struct DiscoveryTarget {
    supplier_id: i64,
    supplier_code: String,
    auth_method_code: String,
    auth_type: String,
    runtime_auth_config_json: String,
    credential_id: Option<i64>,
    secret_ciphertext: Option<String>,
    secret_key_id: Option<String>,
}

struct VerificationTarget {
    supplier_id: i64,
    supplier_code: String,
    protocol_code: String,
    endpoint_id: i64,
    base_url: String,
    credential_id: i64,
    secret_ciphertext: String,
    secret_key_id: String,
    auth_type: String,
    runtime_auth_config_json: String,
    account_default_base_url: Option<String>,
    account_protocols_json: Option<String>,
    supplier_default_base_url: Option<String>,
    supplier_protocols_json: Option<String>,
}

/// 验证时的最终调用 Base URL：与运行时解析链一致（账号配置 > 供应商配置 > 端点地址），
/// 使「连接验证」实际命中的地址与真实调用相同。
fn effective_verification_base_url(target: &VerificationTarget) -> String {
    let account_config = AccountBaseUrlConfig {
        account_default_base_url: target.account_default_base_url.clone(),
        account_protocol_base_urls: parse_protocol_configs(
            target.account_protocols_json.as_deref(),
        ),
        supplier_protocol_base_urls: parse_protocol_configs(
            target.supplier_protocols_json.as_deref(),
        ),
    };
    resolve_upstream_base_url(
        RoutingCapability::Chat,
        verification_protocol_code(&target.protocol_code),
        Some(&account_config),
        target.supplier_default_base_url.clone(),
        Some(target.base_url.clone()),
    )
    .unwrap_or_else(|| target.base_url.clone())
}

fn parse_protocol_configs(value: Option<&str>) -> Vec<AdminLlmProtocolConfig> {
    value
        .map(|value| serde_json::from_str::<Vec<AdminLlmProtocolConfig>>(value).unwrap_or_default())
        .unwrap_or_default()
}

/// 端点协议 → LLM 协议映射（与运行时一致）；历史 openai 兼容协议
/// （openai / openai_v1 / openai_compatible / openai_compat）归为 chat completions，
/// 使账号协议覆盖对旧端点同样生效。
fn verification_protocol_code(protocol_code: &str) -> Option<LlmProtocolCode> {
    let normalized = protocol_code.trim().to_ascii_lowercase();
    if let Some(code) = protocol_code_from_api_code(Some(&normalized)) {
        return Some(code);
    }
    if normalized.starts_with("openai") {
        return Some(LlmProtocolCode::OpenaiChatCompletions);
    }
    None
}

async fn load_discovery_target(
    pool: &PgPool,
    command: &DiscoverAdminUpstreamModelsCommand,
) -> Result<DiscoveryTarget, AdminUpstreamModelDiscoveryError> {
    let supplier_row = sqlx::query(
        r#"
        SELECT supplier.id AS supplier_id,
               supplier.supplier_code,
               auth_method.auth_method_code,
               auth_method.auth_type,
               auth_method.runtime_auth_config::text AS runtime_auth_config_json
        FROM ai_upstream_supplier supplier
        JOIN ai_upstream_supplier_auth_method auth_method
          ON auth_method.tenant_id = supplier.tenant_id
         AND auth_method.organization_id = supplier.organization_id
         AND auth_method.supplier_id = supplier.id
         AND auth_method.auth_method_code = $4
         AND auth_method.status = 1
         AND auth_method.deleted_at IS NULL
        WHERE supplier.tenant_id = $1
          AND supplier.organization_id = $2
          AND supplier.id = $3
          AND supplier.status = 1
          AND supplier.deleted_at IS NULL
        LIMIT 1
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.supplier_id)
    .bind(&command.auth_method_code)
    .fetch_optional(pool)
    .await
    .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?
    .ok_or(AdminUpstreamModelDiscoveryError::TargetNotFound)?;

    let supplier_id: i64 = supplier_row
        .try_get("supplier_id")
        .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?;
    let supplier_code: String = supplier_row
        .try_get("supplier_code")
        .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?;
    let auth_method_code: String = supplier_row
        .try_get("auth_method_code")
        .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?;
    let auth_type: String = supplier_row
        .try_get("auth_type")
        .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?;
    let runtime_auth_config_json: String = supplier_row
        .try_get("runtime_auth_config_json")
        .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?;

    let mut credential_id = None;
    let mut secret_ciphertext = None;
    let mut secret_key_id = None;

    if let Some(account_id) = command.account_id {
        let account_auth_method = sqlx::query(
            r#"
            SELECT account.auth_method_code
            FROM ai_upstream_account account
            WHERE account.tenant_id = $1
              AND account.organization_id = $2
              AND account.id = $3
              AND account.supplier_id = $4
              AND account.status = 1
              AND account.deleted_at IS NULL
            LIMIT 1
            "#,
        )
        .bind(command.subject.tenant_id)
        .bind(command.subject.organization_id)
        .bind(account_id)
        .bind(command.supplier_id)
        .fetch_optional(pool)
        .await
        .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?
        .ok_or(AdminUpstreamModelDiscoveryError::TargetNotFound)?;
        let account_auth_method: String = account_auth_method
            .try_get("auth_method_code")
            .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?;
        if account_auth_method != command.auth_method_code {
            return Err(AdminUpstreamModelDiscoveryError::InvalidConfiguration);
        }

        if command.api_key.is_none() {
            let credential_row = sqlx::query(
                r#"
                SELECT credential.id AS credential_id,
                       credential.secret_ciphertext,
                       credential.secret_key_id
                FROM ai_upstream_account_credential credential
                WHERE credential.tenant_id = $1
                  AND credential.organization_id = $2
                  AND credential.account_id = $3
                  AND credential.auth_method_code = $4
                  AND credential.status = 1
                  AND credential.is_active
                  AND credential.deleted_at IS NULL
                  AND (credential.expires_at IS NULL OR credential.expires_at > CURRENT_TIMESTAMP)
                ORDER BY credential.priority ASC, credential.credential_version DESC, credential.id ASC
                LIMIT 1
                "#,
            )
            .bind(command.subject.tenant_id)
            .bind(command.subject.organization_id)
            .bind(account_id)
            .bind(&command.auth_method_code)
            .fetch_optional(pool)
            .await
            .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?
            .ok_or(AdminUpstreamModelDiscoveryError::TargetNotFound)?;
            credential_id = Some(
                credential_row
                    .try_get("credential_id")
                    .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?,
            );
            secret_ciphertext = Some(
                credential_row
                    .try_get("secret_ciphertext")
                    .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?,
            );
            secret_key_id = Some(
                credential_row
                    .try_get("secret_key_id")
                    .map_err(|_| AdminUpstreamModelDiscoveryError::Internal)?,
            );
        }
    }

    if command.account_id.is_none() && command.api_key.is_none() {
        return Err(AdminUpstreamModelDiscoveryError::InvalidConfiguration);
    }

    Ok(DiscoveryTarget {
        supplier_id,
        supplier_code,
        auth_method_code,
        auth_type,
        runtime_auth_config_json,
        credential_id,
        secret_ciphertext,
        secret_key_id,
    })
}

async fn discover_models(
    pool: &PgPool,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    command: DiscoverAdminUpstreamModelsCommand,
) -> Result<AdminUpstreamModelDiscoveryItem, AdminUpstreamModelDiscoveryError> {
    let target = load_discovery_target(pool, &command).await?;
    let secret = match command.api_key.as_deref() {
        Some(api_key) if !api_key.trim().is_empty() => api_key.trim().to_owned(),
        Some(_) => return Err(AdminUpstreamModelDiscoveryError::InvalidConfiguration),
        None => {
            let account_id = command
                .account_id
                .ok_or(AdminUpstreamModelDiscoveryError::InvalidConfiguration)?;
            let credential_id = target
                .credential_id
                .ok_or(AdminUpstreamModelDiscoveryError::TargetNotFound)?;
            let secret_ciphertext = target
                .secret_ciphertext
                .as_deref()
                .ok_or(AdminUpstreamModelDiscoveryError::TargetNotFound)?;
            let secret_key_id = target
                .secret_key_id
                .as_deref()
                .ok_or(AdminUpstreamModelDiscoveryError::TargetNotFound)?;
            let secret_context = UpstreamCredentialSecretContext::new(
                command.subject.tenant_id,
                command.subject.organization_id,
                account_id,
                credential_id,
            );
            secret_codec
                .decode_secret(secret_context, secret_key_id, secret_ciphertext)
                .map_err(|_| AdminUpstreamModelDiscoveryError::InvalidConfiguration)?
        }
    };
    let auth_profile =
        resolve_upstream_runtime_auth_profile(&target.auth_type, &target.runtime_auth_config_json)
            .map_err(|_| AdminUpstreamModelDiscoveryError::InvalidConfiguration)?;
    let endpoint = UpstreamProviderEndpoint::new(command.base_url.clone(), secret)
        .map_err(|_| AdminUpstreamModelDiscoveryError::InvalidConfiguration)?
        .with_auth_profile(auth_profile);
    let outcome = endpoint
        .discover_models(Duration::from_millis(command.timeout_ms))
        .await
        .map_err(|_| AdminUpstreamModelDiscoveryError::UpstreamUnavailable)?;
    if !outcome.success {
        if (200..300).contains(&outcome.status_code) {
            return Err(AdminUpstreamModelDiscoveryError::InvalidResponse);
        }
        return Err(AdminUpstreamModelDiscoveryError::UpstreamRejected(
            outcome.status_code,
        ));
    }
    Ok(AdminUpstreamModelDiscoveryItem {
        supplier_id: target.supplier_id,
        supplier_code: target.supplier_code,
        account_id: command.account_id,
        auth_method_code: target.auth_method_code,
        base_url: command.base_url,
        models: outcome.models,
        status_code: outcome.status_code,
        latency_ms: outcome.latency_ms,
        discovered_at: command.requested_at,
    })
}

async fn verify_account(
    pool: &PgPool,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    command: VerifyAdminUpstreamAccountCommand,
) -> Result<AdminUpstreamAccountVerificationItem, AdminUpstreamAccountVerificationError> {
    if let Some(item) = mock_verification_item(pool, &command).await? {
        record_mock_verification_result(pool, &command)
            .await
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?;
        return Ok(item);
    }
    let target = load_verification_target(pool, &command).await?;
    ensure_openai_compatible_protocol(&target.protocol_code)?;
    let secret_context = UpstreamCredentialSecretContext::new(
        command.subject.tenant_id,
        command.subject.organization_id,
        command.account_id,
        target.credential_id,
    );
    let secret = secret_codec
        .decode_secret(
            secret_context,
            &target.secret_key_id,
            &target.secret_ciphertext,
        )
        .map_err(|_| AdminUpstreamAccountVerificationError::InvalidConfiguration)?;
    let auth_profile = verification_auth_profile(&target)?;
    let endpoint = UpstreamProviderEndpoint::new(effective_verification_base_url(&target), secret)
        .map_err(|_| AdminUpstreamAccountVerificationError::InvalidConfiguration)?
        .with_auth_profile(auth_profile);
    let outcome = endpoint
        .verify_models(Duration::from_millis(command.timeout_ms))
        .await;
    let (success, status_code, latency_ms, message) = match outcome {
        Ok(outcome) => (
            outcome.success,
            Some(outcome.status_code),
            outcome.latency_ms,
            outcome.message,
        ),
        Err(error) => (false, None, 0, sanitized_verification_error(error)),
    };
    let item = AdminUpstreamAccountVerificationItem {
        account_id: command.account_id,
        supplier_code: target.supplier_code.clone(),
        endpoint_id: target.endpoint_id,
        credential_id: target.credential_id,
        success,
        status_code,
        latency_ms,
        verified_at: command.requested_at.clone(),
        message,
    };
    record_verification_result(pool, &command, &target, &item)
        .await
        .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?;
    Ok(item)
}

/// A mock account has no vendor to verify against: the gateway answers its
/// calls locally. Reporting the placeholder credential as a failed connection
/// would send an operator chasing a vendor outage that cannot exist.
async fn mock_verification_item(
    pool: &PgPool,
    command: &VerifyAdminUpstreamAccountCommand,
) -> Result<Option<AdminUpstreamAccountVerificationItem>, AdminUpstreamAccountVerificationError> {
    let row = sqlx::query(
        r#"
        SELECT account.supplier_code,
               COALESCE(account.preferred_endpoint_id, 0) AS endpoint_id,
               COALESCE((
                   SELECT credential.id
                   FROM ai_upstream_account_credential credential
                   WHERE credential.tenant_id = account.tenant_id
                     AND credential.organization_id = account.organization_id
                     AND credential.account_id = account.id
                     AND credential.is_active
                     AND credential.status = 1
                     AND credential.deleted_at IS NULL
                   ORDER BY credential.priority, credential.id
                   LIMIT 1
               ), 0) AS credential_id
        FROM ai_upstream_account account
        WHERE account.tenant_id = $1
          AND account.organization_id = $2
          AND account.id = $3
          AND account.deleted_at IS NULL
          AND account.mock_enabled
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.account_id)
    .fetch_optional(pool)
    .await
    .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?;
    Ok(row.map(|row| AdminUpstreamAccountVerificationItem {
        account_id: command.account_id,
        supplier_code: row.get("supplier_code"),
        endpoint_id: row.get("endpoint_id"),
        credential_id: row.get("credential_id"),
        success: true,
        status_code: Some(200),
        latency_ms: 0,
        verified_at: command.requested_at.clone(),
        message: "mock vendor enabled: vendor verification skipped".to_owned(),
    }))
}

async fn record_mock_verification_result(
    pool: &PgPool,
    command: &VerifyAdminUpstreamAccountCommand,
) -> DomainResult<()> {
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            account_id, health_status, last_latency_ms, consecutive_error_count,
            last_verified_at, last_success_at
        ) VALUES (
            $6, $2, $3, $1::timestamptz, $1::timestamptz,
            $6, 1, 0, 0, $1::timestamptz, $1::timestamptz
        )
        ON CONFLICT (tenant_id, organization_id, account_id)
        DO UPDATE SET
            health_status = 1,
            last_latency_ms = 0,
            consecutive_error_count = 0,
            last_verified_at = EXCLUDED.last_verified_at,
            last_success_at = EXCLUDED.last_success_at,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(&command.requested_at)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(0_i64)
    .bind(0_i64)
    .bind(command.account_id)
    .execute(pool)
    .await
    .map_err(|error| {
        store_error(
            "failed to record mock upstream account verification result",
            error,
        )
    })?;
    Ok(())
}

async fn load_verification_target(
    pool: &PgPool,
    command: &VerifyAdminUpstreamAccountCommand,
) -> Result<VerificationTarget, AdminUpstreamAccountVerificationError> {
    let row = sqlx::query(
        r#"
        SELECT
            supplier.id AS supplier_id,
            supplier.supplier_code,
            COALESCE(NULLIF(endpoint.protocol_code, ''), supplier.protocol_code) AS protocol_code,
            endpoint.id AS endpoint_id,
            endpoint.base_url,
            credential.id AS credential_id,
            credential.secret_ciphertext,
            credential.secret_key_id,
            auth_method.auth_type,
            auth_method.runtime_auth_config::text AS runtime_auth_config_json,
            account.default_base_url AS account_default_base_url,
            account.protocols::text AS account_protocols_json,
            supplier.default_base_url AS supplier_default_base_url,
            supplier.protocols::text AS supplier_protocols_json
        FROM ai_upstream_account account
        JOIN ai_upstream_supplier supplier
          ON supplier.tenant_id = account.tenant_id
         AND supplier.organization_id = account.organization_id
         AND supplier.id = account.supplier_id
         AND supplier.supplier_code = account.supplier_code
         AND supplier.status = 1
         AND supplier.deleted_at IS NULL
        JOIN ai_upstream_supplier_auth_method auth_method
          ON auth_method.tenant_id = account.tenant_id
         AND auth_method.organization_id = account.organization_id
         AND auth_method.supplier_id = account.supplier_id
         AND auth_method.auth_method_code = account.auth_method_code
         AND auth_method.status = 1
         AND auth_method.deleted_at IS NULL
        JOIN LATERAL (
            SELECT candidate.id, candidate.base_url, candidate.protocol_code
            FROM ai_upstream_supplier_endpoint candidate
            LEFT JOIN ai_upstream_supplier_endpoint_health_state candidate_health
              ON candidate_health.tenant_id = candidate.tenant_id
             AND candidate_health.organization_id = candidate.organization_id
             AND candidate_health.endpoint_id = candidate.id
            WHERE candidate.tenant_id = account.tenant_id
              AND candidate.organization_id = account.organization_id
              AND candidate.supplier_id = account.supplier_id
              AND candidate.status = 1
              AND candidate.deleted_at IS NULL
              AND ($4::bigint IS NULL OR candidate.id = $4)
            ORDER BY
              CASE WHEN candidate.id = account.preferred_endpoint_id THEN 0 ELSE 1 END,
              CASE COALESCE(candidate_health.health_status, 0)
                  WHEN 1 THEN 0
                  WHEN 0 THEN 1
                  ELSE 2
              END,
              candidate.priority ASC,
              candidate.routing_weight DESC,
              candidate.id ASC
            LIMIT 1
        ) endpoint ON TRUE
        JOIN LATERAL (
            SELECT candidate.id, candidate.secret_ciphertext, candidate.secret_key_id
            FROM ai_upstream_account_credential candidate
            WHERE candidate.tenant_id = account.tenant_id
              AND candidate.organization_id = account.organization_id
              AND candidate.account_id = account.id
              AND candidate.auth_method_code = account.auth_method_code
              AND candidate.status = 1
              AND candidate.is_active
              AND candidate.deleted_at IS NULL
              AND (candidate.expires_at IS NULL OR candidate.expires_at > CURRENT_TIMESTAMP)
              AND ($5::bigint IS NULL OR candidate.id = $5)
            ORDER BY candidate.priority ASC, candidate.credential_version DESC, candidate.id ASC
            LIMIT 1
        ) credential ON TRUE
        WHERE account.tenant_id = $1
          AND account.organization_id = $2
          AND account.id = $3
          AND account.status = 1
          AND account.deleted_at IS NULL
        LIMIT 1
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.account_id)
    .bind(command.endpoint_id)
    .bind(command.credential_id)
    .fetch_optional(pool)
    .await
    .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?
    .ok_or(AdminUpstreamAccountVerificationError::TargetNotFound)?;

    Ok(VerificationTarget {
        supplier_id: row
            .try_get("supplier_id")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        supplier_code: row
            .try_get("supplier_code")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        protocol_code: row
            .try_get("protocol_code")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        endpoint_id: row
            .try_get("endpoint_id")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        base_url: row
            .try_get("base_url")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        credential_id: row
            .try_get("credential_id")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        secret_ciphertext: row
            .try_get("secret_ciphertext")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        secret_key_id: row
            .try_get("secret_key_id")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        auth_type: row
            .try_get("auth_type")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        runtime_auth_config_json: row
            .try_get("runtime_auth_config_json")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        account_default_base_url: row
            .try_get("account_default_base_url")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        account_protocols_json: row
            .try_get("account_protocols_json")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        supplier_default_base_url: row
            .try_get("supplier_default_base_url")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
        supplier_protocols_json: row
            .try_get("supplier_protocols_json")
            .map_err(|_| AdminUpstreamAccountVerificationError::Internal)?,
    })
}

fn ensure_openai_compatible_protocol(
    protocol_code: &str,
) -> Result<(), AdminUpstreamAccountVerificationError> {
    let protocol = protocol_code.trim().to_ascii_lowercase().replace('-', "_");
    if matches!(
        protocol.as_str(),
        "openai"
            | "openai_v1"
            | "openai_compatible"
            | "openai_compat"
            | "openai_chat_completions"
            | "openai_responses"
    ) {
        return Ok(());
    }
    Err(AdminUpstreamAccountVerificationError::UnsupportedProtocol)
}

fn verification_auth_profile(
    target: &VerificationTarget,
) -> Result<ProviderAuthProfile, AdminUpstreamAccountVerificationError> {
    resolve_upstream_runtime_auth_profile(&target.auth_type, &target.runtime_auth_config_json)
        .map_err(|_| AdminUpstreamAccountVerificationError::InvalidConfiguration)
}

fn sanitized_verification_error(error: DomainError) -> String {
    let message = error.to_string();
    if message.len() <= 512 {
        message
    } else {
        format!("{}...", message.chars().take(509).collect::<String>())
    }
}

async fn record_verification_result(
    pool: &PgPool,
    command: &VerifyAdminUpstreamAccountCommand,
    target: &VerificationTarget,
    item: &AdminUpstreamAccountVerificationItem,
) -> DomainResult<()> {
    let health_status = if item.success { HEALTHY } else { UNHEALTHY };
    let latency_ms = i32::try_from(item.latency_ms).unwrap_or(i32::MAX);
    let mut tx = pool.begin().await.map_err(|error| {
        store_error(
            "failed to begin upstream account verification result transaction",
            error,
        )
    })?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            account_id, health_status, last_latency_ms, consecutive_error_count,
            last_verified_at, last_success_at, last_failure_at
        ) VALUES (
            $7, $5, $6, $1::timestamptz, $1::timestamptz,
            $7, $2, $3, CASE WHEN $4 THEN 0 ELSE 1 END,
            $1::timestamptz,
            CASE WHEN $4 THEN $1::timestamptz ELSE NULL END,
            CASE WHEN $4 THEN NULL ELSE $1::timestamptz END
        )
        ON CONFLICT (tenant_id, organization_id, account_id)
        DO UPDATE SET
            health_status = EXCLUDED.health_status,
            last_latency_ms = EXCLUDED.last_latency_ms,
            consecutive_error_count = CASE
                WHEN $4 THEN 0
                ELSE ai_upstream_account_health_state.consecutive_error_count + 1
            END,
            last_verified_at = EXCLUDED.last_verified_at,
            last_success_at = CASE
                WHEN $4 THEN EXCLUDED.last_verified_at
                ELSE ai_upstream_account_health_state.last_success_at
            END,
            last_failure_at = CASE
                WHEN $4 THEN ai_upstream_account_health_state.last_failure_at
                ELSE EXCLUDED.last_verified_at
            END,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(&command.requested_at)
    .bind(health_status)
    .bind(latency_ms)
    .bind(item.success)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.account_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| {
        store_error(
            "failed to record upstream account verification result",
            error,
        )
    })?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_supplier_endpoint_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            supplier_id, endpoint_id, health_status, last_latency_ms,
            consecutive_error_count, last_checked_at, last_success_at, last_failure_at
        ) VALUES (
            $7, $5, $6, $1::timestamptz, $1::timestamptz,
            $8, $7, $2, $3, CASE WHEN $4 THEN 0 ELSE 1 END,
            $1::timestamptz,
            CASE WHEN $4 THEN $1::timestamptz ELSE NULL END,
            CASE WHEN $4 THEN NULL ELSE $1::timestamptz END
        )
        ON CONFLICT (tenant_id, organization_id, endpoint_id)
        DO UPDATE SET
            supplier_id = EXCLUDED.supplier_id,
            health_status = EXCLUDED.health_status,
            last_latency_ms = EXCLUDED.last_latency_ms,
            consecutive_error_count = CASE
                WHEN $4 THEN 0
                ELSE ai_upstream_supplier_endpoint_health_state.consecutive_error_count + 1
            END,
            last_checked_at = EXCLUDED.last_checked_at,
            last_success_at = CASE
                WHEN $4 THEN EXCLUDED.last_checked_at
                ELSE ai_upstream_supplier_endpoint_health_state.last_success_at
            END,
            last_failure_at = CASE
                WHEN $4 THEN ai_upstream_supplier_endpoint_health_state.last_failure_at
                ELSE EXCLUDED.last_checked_at
            END,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(&command.requested_at)
    .bind(health_status)
    .bind(latency_ms)
    .bind(item.success)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(target.endpoint_id)
    .bind(target.supplier_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| {
        store_error(
            "failed to record upstream endpoint verification result",
            error,
        )
    })?;
    sqlx::query(
        r#"
        UPDATE ai_upstream_account_credential
        SET last_verified_at = $1::timestamptz
        WHERE tenant_id = $2 AND organization_id = $3 AND id = $4 AND account_id = $5
          AND deleted_at IS NULL
        "#,
    )
    .bind(&command.requested_at)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(target.credential_id)
    .bind(command.account_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| {
        store_error(
            "failed to record upstream credential verification result",
            error,
        )
    })?;
    tx.commit().await.map_err(|error| {
        store_error(
            "failed to commit upstream account verification result",
            error,
        )
    })?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn target(auth_type: &str) -> VerificationTarget {
        VerificationTarget {
            supplier_id: 1,
            supplier_code: "openai".to_owned(),
            protocol_code: "openai_v1".to_owned(),
            endpoint_id: 2,
            base_url: "https://api.openai.com".to_owned(),
            credential_id: 3,
            secret_ciphertext: "encrypted-credential".to_owned(),
            secret_key_id: "test-key".to_owned(),
            auth_type: auth_type.to_owned(),
            runtime_auth_config_json: r#"{"credentialTransport":"bearer","defaultHeaders":{}}"#
                .to_owned(),
            account_default_base_url: None,
            account_protocols_json: None,
            supplier_default_base_url: None,
            supplier_protocols_json: None,
        }
    }

    #[test]
    fn verification_protocols_are_explicitly_registered() {
        for protocol in ["openai", "openai-v1", "openai_compatible", "openai-compat"] {
            assert!(ensure_openai_compatible_protocol(protocol).is_ok());
        }
        assert_eq!(
            AdminUpstreamAccountVerificationError::UnsupportedProtocol,
            ensure_openai_compatible_protocol("anthropic_messages").unwrap_err()
        );
    }

    #[test]
    fn verification_auth_types_are_explicitly_registered() {
        for auth_type in ["api_key", "bearer_token", "custom"] {
            assert!(verification_auth_profile(&target(auth_type)).is_ok());
        }
        assert_eq!(
            AdminUpstreamAccountVerificationError::InvalidConfiguration,
            verification_auth_profile(&target("unsupported")).unwrap_err()
        );
    }

    #[test]
    fn verification_base_url_prefers_account_config_then_supplier_config_then_endpoint() {
        // 账号协议覆盖优先于端点地址（历史 openai_v1 端点协议归为 chat completions）
        let mut override_target = target("api_key");
        override_target.account_protocols_json = Some(
            r#"[{"protocolCode":"openai_chat_completions","baseUrl":"https://account-chat.example.com"}]"#
                .to_owned(),
        );
        assert_eq!(
            "https://account-chat.example.com",
            effective_verification_base_url(&override_target)
        );

        // 账号默认地址优先于供应商协议与端点地址
        let mut default_target = target("api_key");
        default_target.account_default_base_url =
            Some("https://account-default.example.com".to_owned());
        default_target.supplier_protocols_json = Some(
            r#"[{"protocolCode":"openai_chat_completions","baseUrl":"https://supplier-chat.example.com"}]"#
                .to_owned(),
        );
        assert_eq!(
            "https://account-default.example.com",
            effective_verification_base_url(&default_target)
        );

        // 供应商协议地址优先于端点地址
        let mut supplier_target = target("api_key");
        supplier_target.supplier_protocols_json = Some(
            r#"[{"protocolCode":"openai_chat_completions","baseUrl":"https://supplier-chat.example.com"}]"#
                .to_owned(),
        );
        assert_eq!(
            "https://supplier-chat.example.com",
            effective_verification_base_url(&supplier_target)
        );

        // 无任何账号/供应商配置时回退端点地址
        assert_eq!(
            "https://api.openai.com",
            effective_verification_base_url(&target("api_key"))
        );
    }

    #[test]
    fn discovery_target_sql_enforces_scope_ownership_and_credential_lifecycle() {
        let source = include_str!("verifier.rs");
        for required_clause in [
            "FROM ai_upstream_supplier supplier",
            "WHERE supplier.tenant_id = $1",
            "AND supplier.organization_id = $2",
            "AND supplier.id = $3",
            "auth_method.supplier_id = supplier.id",
            "AND auth_method.auth_method_code = $4",
            "FROM ai_upstream_account account",
            "AND account.supplier_id = $4",
            "FROM ai_upstream_account_credential credential",
            "AND credential.account_id = $3",
            "AND credential.auth_method_code = $4",
            "AND credential.status = 1",
            "AND credential.is_active",
            "credential.expires_at > CURRENT_TIMESTAMP",
        ] {
            assert!(
                source.contains(required_clause),
                "discovery target SQL is missing: {required_clause}"
            );
        }
    }

    #[test]
    fn verification_target_sql_enforces_scope_ownership_and_credential_lifecycle() {
        let source = include_str!("verifier.rs");
        for required_clause in [
            "WHERE account.tenant_id = $1",
            "AND account.organization_id = $2",
            "AND account.id = $3",
            "candidate.tenant_id = account.tenant_id",
            "candidate.organization_id = account.organization_id",
            "candidate.supplier_id = account.supplier_id",
            "candidate.account_id = account.id",
            "candidate.auth_method_code = account.auth_method_code",
            "candidate.status = 1",
            "candidate.is_active",
            "candidate.expires_at > CURRENT_TIMESTAMP",
            "$4::bigint IS NULL OR candidate.id = $4",
            "$5::bigint IS NULL OR candidate.id = $5",
        ] {
            assert!(
                source.contains(required_clause),
                "verification target SQL is missing: {required_clause}"
            );
        }
    }
}
