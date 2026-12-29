//! Issues and reveals organization-scoped `ok-` model-provider API keys.
//!
//! Each active `(tenant_id, organization_id, user_id, upstream_id)` route owns
//! one `ok-<upstream_id>-<secret>` key for the authenticated organization
//! member who loaded the provider document. `upstream_id = 0` is the
//! organization default pool key. The raw secret is encrypted with the shared
//! API key secret-storage codec and returned only to that member's provider
//! document loader. The key record keeps `organization_id > 0` and a positive
//! `user_id`, so organization billing, membership, and team-seat admission
//! resolve from the same verified subject as every other organization-bound
//! credential instead of falling into the tenant/platform bucket.
//! An organization key is never shared across organization members.

use std::sync::Arc;

use sqlx::{PgPool, Row};

use crate::application::{
    ApiKeySecretContext, ApiKeySecretHasher, ApiKeySecretStorageConfig, EntityUuidGenerator,
};
use crate::domain::{
    ok_api_key_prefix, DomainError, DomainResult, DEFAULT_ACCOUNT_GROUP_CODE,
};
use crate::infrastructure::api_key_secret_generator::generate_ok_api_key_secret;
use crate::infrastructure::OsApiKeySecretGenerator;
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;

const HASH_ALG: &str = "HMAC_SHA256";
const SECRET_VERSION: i64 = 1;
const SECRET_MODE_PLAINTEXT: &str = "plaintext";
const SECRET_MODE_CIPHERTEXT: &str = "ciphertext";

#[derive(Clone)]
pub struct ProviderApiKeyIssuer {
    pool: PgPool,
    hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    secret_storage: ApiKeySecretStorageConfig,
}

impl ProviderApiKeyIssuer {
    pub fn new(
        pool: PgPool,
        hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
        secret_storage: ApiKeySecretStorageConfig,
    ) -> Self {
        Self {
            pool,
            hasher,
            secret_storage,
        }
    }

    /// Return the active raw `ok-` key for one organization member and route,
    /// creating it with the organization default account group when missing.
    pub async fn ensure_key(
        &self,
        tenant_id: i64,
        organization_id: i64,
        user_id: i64,
        upstream_id: i64,
    ) -> DomainResult<String> {
        if tenant_id <= 0 || organization_id <= 0 || user_id <= 0 || upstream_id < 0 {
            return Err(DomainError::new(
                "ok- provider api keys require a tenant, organization, member user, and non-negative upstream id",
            ));
        }
        let prefix = ok_api_key_prefix(upstream_id);
        let mut tx = self
            .pool
            .begin()
            .await
            .map_err(|error| DomainError::new(format!("failed to begin ok key transaction: {error}")))?;
        sqlx::query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)")
            .bind(format!(
                "ok-provider-key:{tenant_id}:{organization_id}:{user_id}:{upstream_id}"
            ))
            .execute(&mut *tx)
            .await
            .map_err(|error| DomainError::new(format!("failed to lock ok key route: {error}")))?;

        let existing = sqlx::query(
            r#"
            SELECT id, key_secret_mode, key_secret_plaintext, key_secret_ciphertext,
                   key_secret_key_id
            FROM iam_gateway_api_key
            WHERE tenant_id = $1
              AND organization_id = $2
              AND user_id = $4
              AND key_prefix = $3
              AND status = 1
              AND deleted_at IS NULL
              AND revoked_at IS NULL
              AND (expire_at IS NULL OR expire_at > CURRENT_TIMESTAMP)
            ORDER BY id DESC
            LIMIT 1
            "#,
        )
        .bind(tenant_id)
        .bind(organization_id)
        .bind(&prefix)
        .bind(user_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|error| DomainError::new(format!("failed to read ok key: {error}")))?;
        if let Some(row) = existing {
            let key_id: i64 = row
                .try_get("id")
                .map_err(|error| DomainError::new(error.to_string()))?;
            let raw = decode_key(&self.secret_storage, tenant_id, organization_id, key_id, &row)?;
            tx.commit().await.map_err(|error| {
                DomainError::new(format!("failed to finish ok key transaction: {error}"))
            })?;
            return raw.ok_or_else(|| {
                DomainError::new("stored ok- provider api key has no readable secret material")
            });
        }

        let group = sqlx::query(
            r#"
            SELECT id, group_code
            FROM ai_upstream_account_group
            WHERE tenant_id = $1
              AND organization_id = $2
              AND status = 1
              AND deleted_at IS NULL
            ORDER BY is_default DESC,
                     (group_code = $3) DESC,
                     (group_code = 'default') DESC,
                     priority ASC,
                     id ASC
            LIMIT 1
            "#,
        )
        .bind(tenant_id)
        .bind(organization_id)
        .bind(DEFAULT_ACCOUNT_GROUP_CODE)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|error| {
            DomainError::new(format!("failed to resolve organization default pool: {error}"))
        })?
        .ok_or_else(|| {
            DomainError::new(
                "organization has no active default account pool for ok- provider api key",
            )
        })?;
        let group_id: i64 = group
            .try_get("id")
            .map_err(|error| DomainError::new(error.to_string()))?;
        let group_code: String = group
            .try_get("group_code")
            .map_err(|error| DomainError::new(error.to_string()))?;

        let uuid_generator = OsApiKeySecretGenerator;
        let key_uuid = uuid_generator.generate_entity_uuid()?;
        let binding_uuid = uuid_generator.generate_entity_uuid()?;
        let key_id = next_cloud_runtime_id("ok provider api key creation")?;
        let raw_key = generate_ok_api_key_secret(upstream_id)?;
        let key_hash = self.hasher.hash_secret(&raw_key)?;
        let (secret_mode, secret_plaintext, secret_ciphertext, secret_key_id) =
            encode_key(&self.secret_storage, tenant_id, organization_id, key_id, &raw_key)?;
        let name = if upstream_id == 0 {
            "Organization default pool".to_owned()
        } else {
            format!("Organization model provider {upstream_id}")
        };
        let display_masked = format!("{prefix}********");
        let idempotency_key = format!(
            "ok-{tenant_id}-{organization_id}-{user_id}-{upstream_id}-{}",
            uuid_generator.generate_entity_uuid()?
        );
        let metadata = serde_json::json!({
            "runtime": { "defaultForRuntime": false },
            "okKey": { "upstreamId": upstream_id, "userId": user_id, "organizationId": organization_id },
        })
        .to_string();

        sqlx::query(
            r#"
            INSERT INTO iam_gateway_api_key
                (id, uuid, tenant_id, organization_id, user_id, account_group_id,
                 name, key_prefix, key_display_masked, key_hash, hash_alg, secret_version,
                 key_secret_mode, key_secret_plaintext, key_secret_ciphertext,
                 key_secret_key_id, idempotency_key, status, metadata)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                 $13, $14, $15, $16, $17, 1, $18::jsonb)
            "#,
        )
        .bind(key_id)
        .bind(format!("okkey-{key_uuid}"))
        .bind(tenant_id)
        .bind(organization_id)
        .bind(user_id)
        .bind(group_id)
        .bind(&name)
        .bind(&prefix)
        .bind(&display_masked)
        .bind(&key_hash)
        .bind(HASH_ALG)
        .bind(SECRET_VERSION)
        .bind(&secret_mode)
        .bind(secret_plaintext)
        .bind(secret_ciphertext)
        .bind(secret_key_id)
        .bind(&idempotency_key)
        .bind(&metadata)
        .execute(&mut *tx)
        .await
        .map_err(|error| DomainError::new(format!("failed to create ok key: {error}")))?;

        sqlx::query(
            r#"
            INSERT INTO iam_gateway_api_key_account_group
                (id, uuid, tenant_id, organization_id, data_scope, status,
                 created_at, updated_at, version, metadata, user_id, api_key_id,
                 account_group_id, account_group_code, binding_role, routing_strategy,
                 priority, weight)
            VALUES
                ($1, $2, $3, $4, 0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0,
                 '{}'::jsonb, $8, $5, $6, $7, 'route', 'auto', 100, 100)
            "#,
        )
        .bind(next_cloud_runtime_id("ok provider key binding")?)
        .bind(format!("okbind-{binding_uuid}"))
        .bind(tenant_id)
        .bind(organization_id)
        .bind(key_id)
        .bind(group_id)
        .bind(&group_code)
        .bind(user_id)
        .execute(&mut *tx)
        .await
        .map_err(|error| DomainError::new(format!("failed to bind ok key pool: {error}")))?;

        tx.commit()
            .await
            .map_err(|error| DomainError::new(format!("failed to commit ok key: {error}")))?;
        Ok(raw_key)
    }
}

fn encode_key(
    secret_storage: &ApiKeySecretStorageConfig,
    tenant_id: i64,
    organization_id: i64,
    key_id: i64,
    raw_key: &str,
) -> DomainResult<(String, Option<String>, Option<String>, Option<String>)> {
    if !secret_storage.is_ciphertext() {
        return Ok((
            SECRET_MODE_PLAINTEXT.to_owned(),
            Some(raw_key.to_owned()),
            None,
            None,
        ));
    }
    let encoded = secret_storage.codec().encode_secret(
        ApiKeySecretContext::new(tenant_id, organization_id, key_id),
        raw_key,
    )?;
    Ok((
        SECRET_MODE_CIPHERTEXT.to_owned(),
        None,
        Some(encoded.ciphertext),
        Some(encoded.key_id),
    ))
}

fn decode_key(
    secret_storage: &ApiKeySecretStorageConfig,
    tenant_id: i64,
    organization_id: i64,
    key_id: i64,
    row: &sqlx::postgres::PgRow,
) -> DomainResult<Option<String>> {
    let secret_mode: String = row
        .try_get("key_secret_mode")
        .map_err(|error| DomainError::new(error.to_string()))?;
    if secret_mode.eq_ignore_ascii_case(SECRET_MODE_PLAINTEXT) {
        let plaintext: Option<String> = row
            .try_get("key_secret_plaintext")
            .map_err(|error| DomainError::new(error.to_string()))?;
        return Ok(plaintext
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty()));
    }
    if !secret_mode.eq_ignore_ascii_case(SECRET_MODE_CIPHERTEXT) {
        return Ok(None);
    }
    let ciphertext: Option<String> = row
        .try_get("key_secret_ciphertext")
        .map_err(|error| DomainError::new(error.to_string()))?;
    let key_id_value: Option<String> = row
        .try_get("key_secret_key_id")
        .map_err(|error| DomainError::new(error.to_string()))?;
    let (Some(ciphertext), Some(key_id_value)) = (ciphertext, key_id_value) else {
        return Ok(None);
    };
    secret_storage
        .codec()
        .decode_secret(
            ApiKeySecretContext::new(tenant_id, organization_id, key_id),
            &key_id_value,
            &ciphertext,
        )
        .map(Some)
        .map_err(|_| DomainError::new("ok- provider api key secret could not be decrypted"))
}
