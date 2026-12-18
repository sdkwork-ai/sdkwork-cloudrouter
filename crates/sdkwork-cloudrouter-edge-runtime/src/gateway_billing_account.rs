use std::sync::Arc;

use chrono::{Duration, Utc};
use sdkwork_account_repository_sqlx::{PostgresBillingPolicyStore, PostgresCommerceAccountStore};
use sdkwork_account_service::{
    AppendLedgerEntryCommand, BillingAuthorizationQuery, BillingPolicyResolveQuery,
    CreateAccountHoldCommand, ReleaseAccountHoldCommand, SettleAccountHoldCommand,
    WalletAccountListQuery,
};
use sdkwork_cloudrouter_router_service::domain::DomainError;
use sdkwork_cloudrouter_router_service::ports::{
    parse_recharge_settings_model, CustomerChargeMode, GatewayBillingAmount, GatewayBillingContext,
    GatewayBillingFuture, GatewayBillingSettlementMode, GatewayBillingStore, RechargeSettingsModel,
    TeamSeatAdmission, TeamSeatAdmissionRequest, TeamSeatAdmissionResolver, TeamServiceCreditQuery,
};
use sdkwork_contract_service::{
    BillingAdmission, BillingPolicyParams, CommerceAccountAssetType, CommerceLedgerDirection,
    CommerceMoney, CommerceRequestHash, CommerceServiceError, CommerceServiceErrorKind,
};
use sqlx::{PgPool, Row};
use std::collections::BTreeMap;

const BUSINESS_TYPE: &str = "gateway_invocation_billing";
const TOKEN_BANK_CURRENCY_CODE: &str = "TOKEN_BANK";
/// Request-scoped idempotency suffix for the account-hold release operation.
/// Each billing operation carries a distinct suffix so ledger mutations are
/// idempotent and recoverable by the async settlement worker.
const RELEASE_SUFFIX: &str = "release";
/// Request-scoped idempotency suffix for the actual-consumption capture.
const CONSUMPTION_SUFFIX: &str = "consumption";
/// Request-scoped idempotency suffix used when the frozen hold is already gone
/// (expired by the TTL sweep, or released before settlement). The spend still
/// happened, so it is captured as a single postpaid debit under its own
/// idempotency key: reusing `consumption` would collide with the hold settle
/// scope, and reusing `postpaid` would collide with a genuine overage debit
/// from the same request.
const EXPIRED_HOLD_CAPTURE_SUFFIX: &str = "hold-expired-capture";
/// Active cash→points exchange rule marker (mirrors sdkwork-order). The
/// recharge settings model is parsed from this rule's base points-per-CNY
/// rate plus its child currency→CNY rates, and is reused for usage debit
/// conversion so a funded wallet and a charged fiat amount stay consistent.
const CASH_TO_POINTS_RULE_NO: &str = "CASH_TO_POINTS";
const PLATFORM_CATALOG_ORGANIZATION_ID: i64 = 0;
const ENV_PLATFORM_CATALOG_TENANT_ID: &str = "SDKWORK_ORDER_PLATFORM_CATALOG_TENANT_ID";
const DEFAULT_PLATFORM_CATALOG_TENANT_ID: i64 = 100_001;
/// Reads the account-owned team Token Bank wallet for one organization.
///
/// Mirrors `PostgresBillingPolicyStore::evaluate_billing`'s wallet identifier.
const TEAM_TOKEN_BANK_WALLET_SQL: &str = r#"
SELECT id, available_amount
FROM acct_account
WHERE tenant_id = $1
  AND organization_id = $2
  AND owner_type = 'ORGANIZATION'
  AND owner_id = $2
  AND asset_code = 'token_bank'
  AND account_purpose = 'GENERAL'
ORDER BY id ASC
LIMIT 1
"#;
/// Sums live, unexpired, unreserved Token Bank lot balances for one account.
///
/// `acct_token_bank_lot.remaining_amount` is the unreserved (spendable) part of
/// a lot; `reserved_amount` is already frozen by current holds. Expired or
/// inactive lots are excluded even when the aggregate balance has not been
/// swept yet.
const TEAM_TOKEN_BANK_USABLE_LOT_SQL: &str = r#"
SELECT
    COUNT(*) AS lot_count,
    CAST(COALESCE(SUM(CASE
        WHEN status = 1
         AND remaining_amount > 0
         AND (expires_at IS NULL OR expires_at > now())
        THEN remaining_amount ELSE 0 END), 0) AS BIGINT) AS usable_remaining
FROM acct_token_bank_lot
WHERE tenant_id = $1 AND account_id = $2
"#;
/// Bounded attempts for one account mutation that lost the wallet's optimistic
/// version race.
///
/// Every hold/ledger write on `acct_account` is guarded by
/// `UPDATE ... WHERE id = $1 AND version = $n`, and the account repository does
/// not retry: the loser of a concurrent mutation on the SAME wallet receives
/// `CommerceServiceErrorKind::Conflict` ("commerce account balance update was
/// not applied atomically"). One wallet serves every parallel request of one
/// user, so under concurrency this is a normal outcome, not an exceptional one.
/// A settle that loses the race used to be dropped on the floor: the provider
/// had already completed, so `BillingTransactionInterceptor::on_error`
/// deliberately keeps the reservation, and the frozen amount stayed unavailable
/// for the whole hold TTL while the invocation's usage fact stayed unbilled.
/// Each mutation below is idempotent on its request-scoped key, so replaying it
/// after a conflict either applies the same change against the fresh version or
/// replays the already-committed outcome. The loop is bounded and jittered so a
/// genuinely hot wallet cannot turn a request into an unbounded retry storm.
const ACCOUNT_CONFLICT_ATTEMPTS: u32 = 4;
/// Base backoff for a lost version race (doubles per attempt, plus jitter).
const ACCOUNT_CONFLICT_BACKOFF_MS: u64 = 4;

/// Whether an account-store rejection is the optimistic-version race that a
/// replay can resolve.
///
/// Only `Conflict` qualifies, and only when the conflict is the wallet row's
/// version race. An idempotency-key conflict ("used with a different request
/// hash") is also reported as `Conflict`, but it is terminal: replaying the same
/// key cannot make a drifted payload match. Insufficient balance, invalid state,
/// validation and storage failures are terminal for the same reason — retrying a
/// shortfall would only burn the request budget and delay the 402 the caller
/// needs in order to recharge.
fn is_account_conflict(error: &CommerceServiceError) -> bool {
    matches!(error.kind(), CommerceServiceErrorKind::Conflict)
        && !error.message().to_ascii_lowercase().contains("idempotency")
}

/// Replays an idempotent account mutation while it loses the wallet's version
/// race, up to [`ACCOUNT_CONFLICT_ATTEMPTS`] total attempts.
async fn retry_account_conflict<T, F, Fut>(mut attempt: F) -> Result<T, CommerceServiceError>
where
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = Result<T, CommerceServiceError>>,
{
    let mut failures = 0_u32;
    loop {
        match attempt().await {
            Ok(value) => return Ok(value),
            Err(error)
                if is_account_conflict(&error) && failures + 1 < ACCOUNT_CONFLICT_ATTEMPTS =>
            {
                failures += 1;
                tracing::debug!(
                    attempt = failures,
                    error = %error.message(),
                    "account balance mutation lost the version race; replaying the idempotent operation"
                );
                let shift = failures.min(4);
                let backoff = ACCOUNT_CONFLICT_BACKOFF_MS
                    .saturating_mul(1_u64 << shift)
                    // Jitter keeps parallel losers of the same wallet from
                    // replaying in lockstep and re-colliding on every round.
                    .saturating_add(jitter_millis());
                tokio::time::sleep(std::time::Duration::from_millis(backoff)).await;
            }
            Err(error) => return Err(error),
        }
    }
}

/// Sub-millisecond jitter sourced from the runtime clock so the retry needs no
/// extra dependency in this crate.
fn jitter_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| u64::from(elapsed.subsec_nanos()) % 5)
        .unwrap_or(0)
}

pub struct PostgresGatewayBillingStore {
    pool: PgPool,
    account_store: Arc<PostgresCommerceAccountStore>,
    settlement_mode: GatewayBillingSettlementMode,
    settlement_worker_enabled: bool,
}

impl PostgresGatewayBillingStore {
    pub fn new(
        pool: PgPool,
        account_store: Arc<PostgresCommerceAccountStore>,
        settlement_worker_enabled: bool,
    ) -> Self {
        let settlement_mode = match std::env::var("SDKWORK_CLOUDROUTER_BILLING_SETTLEMENT_MODE")
            .ok()
            .as_deref()
            .map(|value| value.trim().to_ascii_lowercase())
            .as_deref()
        {
            Some("async") | Some("asynchronous") => GatewayBillingSettlementMode::Asynchronous,
            _ => GatewayBillingSettlementMode::Synchronous,
        };
        Self {
            pool,
            account_store,
            settlement_mode,
            settlement_worker_enabled,
        }
    }

    async fn account(
        &self,
        context: &GatewayBillingContext,
    ) -> Result<sdkwork_account_service::WalletAccountItem, DomainError> {
        // 计费主体决定钱包定位：个人 → (org=key org, USER, user_id)；
        // 团队 → (org=团队 org, ORGANIZATION, owner=团队 org id)。
        // owner_type 是 acct_account 唯一键的组成部分，钱包服务会按该
        // 组合懒建户（首次预扣/入账自动初始化团队钱包）。
        let mut query = WalletAccountListQuery::new(
            &context.tenant_id.to_string(),
            Some(&context.organization_id.to_string()),
            &context.wallet_owner_user_id(),
            Some(CommerceAccountAssetType::TokenBank),
        )
        .map_err(|error| DomainError::new(error.message().to_owned()))?;
        query.owner_type = Some(context.wallet_owner_type().to_owned());
        self.account_store
            .retrieve_wallet_account_for_asset(query, CommerceAccountAssetType::TokenBank)
            .await
            .map_err(|error| DomainError::new(error.message().to_owned()))
    }

    async fn append(
        &self,
        context: &GatewayBillingContext,
        amount: &GatewayBillingAmount,
        direction: CommerceLedgerDirection,
        suffix: &str,
    ) -> Result<(), DomainError> {
        if amount.amount == "0" {
            return Ok(());
        }
        if amount
            .amount
            .parse::<i128>()
            .map_or(true, |value| value < 0)
        {
            return Err(DomainError::new(
                "billing ledger amount must be a non-negative integer",
            ));
        }
        let account = self.account(context).await?;
        let money = CommerceMoney::new(&amount.amount)
            .map_err(|error| DomainError::new(error.to_owned()))?;
        let transaction_no = format!("cloudrouter:{}:{}", context.request_id, suffix);
        let idempotency_key = transaction_no.clone();
        let command = AppendLedgerEntryCommand::new(
            &context.tenant_id.to_string(),
            Some(&context.organization_id.to_string()),
            &account.id,
            // 台账属主 = 钱包属主（团队计费为组织 id，个人为用户 id）。
            &context.wallet_owner_user_id(),
            CommerceAccountAssetType::TokenBank,
            // Token Bank is an account asset, not a fiat pricing currency.
            // Pricing may be expressed in USD or another display currency,
            // but the account ledger must always target its canonical asset
            // currency or the debit can land in a non-spendable wallet.
            Some(TOKEN_BANK_CURRENCY_CODE),
            direction,
            money,
            BUSINESS_TYPE,
            &transaction_no,
            &context.request_id,
            &idempotency_key,
        )
        .map_err(|error| DomainError::new(error.message().to_owned()))?
        .with_account_subject(context.wallet_owner_type(), "GENERAL");
        // The account service treats an idempotency key with a different
        // request hash as payload drift. Hash the complete immutable ledger
        // command, not only the transaction number; pricing/config changes
        // must never be silently replayed as the old amount or direction.
        let request_hash_payload = format!(
            "{}|{}|{}|{}|{}|{}|{}|{}|{}|{}|{}|{}",
            command.tenant_id,
            command.organization_id.as_deref().unwrap_or_default(),
            account.id,
            command.owner_user_id,
            command.asset_type.as_str(),
            command.currency_code.as_deref().unwrap_or_default(),
            command.direction.as_str(),
            command.amount.as_str(),
            command.business_type,
            command.transaction_no,
            command.request_no,
            command.idempotency_key,
        );
        let hash = CommerceRequestHash::new(&sha256_hex(&request_hash_payload))
            .map_err(|error| DomainError::new(error.message().to_owned()))?;
        let account_store = Arc::clone(&self.account_store);
        retry_account_conflict(|| {
            let account_store = Arc::clone(&account_store);
            let command = command.clone();
            let hash = hash.clone();
            async move { account_store.append_ledger_entry(command, hash).await }
        })
        .await
        .map_err(|error| DomainError::new(error.message().to_owned()))?;
        Ok(())
    }

    /// Freezes a prepaid reservation into an account hold. No ledger entry is
    /// written, so a successful invocation records exactly one actual-consumption
    /// debit at settlement and a failed invocation produces no history at all.
    async fn create_hold(
        &self,
        context: &GatewayBillingContext,
        amount: &GatewayBillingAmount,
    ) -> Result<String, DomainError> {
        if amount
            .amount
            .parse::<i128>()
            .map_or(true, |value| value <= 0)
        {
            return Err(DomainError::new(
                "billing precharge hold must be a positive integer amount",
            ));
        }
        let account = self.account(context).await?;
        let money = CommerceMoney::new(&amount.amount)
            .map_err(|error| DomainError::new(error.to_owned()))?;
        let business_no = format!("cloudrouter:{}:precharge", context.request_id);
        let idempotency_key = business_no.clone();
        let expires_at = (Utc::now() + prepay_hold_ttl()).to_rfc3339();
        let command = CreateAccountHoldCommand::new(
            &context.tenant_id.to_string(),
            Some(&context.organization_id.to_string()),
            &account.id,
            // 预扣属主 = 钱包属主（团队计费为组织 id）；source_id 保持
            // 实际发起成员的 user id（数值型，审计溯源）。
            &context.wallet_owner_user_id(),
            CommerceAccountAssetType::TokenBank,
            money,
            BUSINESS_TYPE,
            &business_no,
            "gateway",
            // `acct_hold.source_id` is BIGINT; the account repository rejects
            // non-int64 values with "source_id must be a valid int64". The
            // request id is a UUID and must not be passed here. Use the caller
            // user id as the gateway billing source identity (request
            // traceability is already carried by business_no/idempotency_key,
            // which embed the request id).
            &context.user_id.to_string(),
            &business_no,
            &idempotency_key,
            Some(expires_at.as_str()),
        )
        .map_err(|error| DomainError::new(error.message().to_owned()))?
        .with_account_subject(context.wallet_owner_type(), "GENERAL");
        let request_hash_payload = format!(
            "{}|{}|{}|{}|{}|{}|{}|{}|{}|{}|{}|{}|{}",
            command.tenant_id,
            command.organization_id.as_deref().unwrap_or_default(),
            account.id,
            command.owner_user_id,
            command.asset_type.as_str(),
            command.amount.as_str(),
            command.business_type,
            command.business_no,
            command.source_type,
            command.source_id,
            command.request_no,
            command.idempotency_key,
            command.expires_at.as_deref().unwrap_or_default(),
        );
        let hash = CommerceRequestHash::new(&sha256_hex(&request_hash_payload))
            .map_err(|error| DomainError::new(error.message().to_owned()))?;
        // The command (and therefore the request hash) is built ONCE per hold.
        // Rebuilding it inside the retry would recompute `expires_at` from a new
        // `Utc::now()`, so a replayed precharge would arrive with a different
        // hash and the account store would reject it as payload drift instead of
        // replaying the hold that already exists.
        let account_store = Arc::clone(&self.account_store);
        let outcome = retry_account_conflict(|| {
            let account_store = Arc::clone(&account_store);
            let command = command.clone();
            let hash = hash.clone();
            async move { account_store.create_account_hold(command, hash).await }
        })
        .await
        .map_err(account_hold_error)?;
        Ok(outcome.hold.uuid)
    }

    /// Releases a frozen reservation back to the available balance. Writes no
    /// ledger entry, so releasing a precharge on a failed invocation leaves the
    /// wallet history without any transaction. Returns `Ok` if the hold was
    /// already released or expired so release is safe to replay exactly once.
    async fn release_hold_inner(
        &self,
        context: &GatewayBillingContext,
        hold_id: &str,
    ) -> Result<(), DomainError> {
        let request_no = format!("cloudrouter:{}:{}", context.request_id, RELEASE_SUFFIX);
        let idempotency_key = request_no.clone();
        let command = ReleaseAccountHoldCommand::new(
            &context.tenant_id.to_string(),
            hold_id,
            &request_no,
            &idempotency_key,
        )
        .map_err(|error| DomainError::new(error.message().to_owned()))?;
        let request_hash_payload = format!(
            "{}|{}|{}|{}",
            command.tenant_id, command.hold_id, command.request_no, command.idempotency_key
        );
        let hash = CommerceRequestHash::new(&sha256_hex(&request_hash_payload))
            .map_err(|error| DomainError::new(error.message().to_owned()))?;
        let account_store = Arc::clone(&self.account_store);
        let outcome = retry_account_conflict(|| {
            let account_store = Arc::clone(&account_store);
            let command = command.clone();
            let hash = hash.clone();
            async move { account_store.release_account_hold(command, hash).await }
        })
        .await;
        match outcome {
            Ok(_) => Ok(()),
            Err(error) => {
                let message = error.message().to_owned();
                if hold_is_gone(&message) {
                    // Already released (replay) or expired after a long-running
                    // invocation; nothing left to unfreeze.
                    return Ok(());
                }
                Err(DomainError::new(message))
            }
        }
    }
}

impl GatewayBillingStore for PostgresGatewayBillingStore {
    fn billing_wallet_id<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, Option<String>> {
        Box::pin(async move {
            let account = self.account(&context).await?;
            Ok(Some(account.uuid))
        })
    }

    /// Reads the funding policy the account service resolved for this subject.
    ///
    /// The policy store is a pool wrapper, so building one per call costs a
    /// clone and keeps this adapter free of a second injected dependency.
    fn billing_policy<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, BillingPolicyParams> {
        let policy_store = PostgresBillingPolicyStore::new(self.pool.clone());
        Box::pin(async move {
            let resolved = policy_store
                .resolve_billing_policy(&BillingPolicyResolveQuery {
                    tenant_id: context.tenant_id.to_string(),
                    organization_id: Some(context.organization_id.to_string()),
                    owner_user_id: context.user_id.to_string(),
                    api_key_id: context.api_key_id.map(|value| value.to_string()),
                })
                .await
                .map_err(|error| DomainError::new(error.message().to_owned()))?;
            match resolved {
                Some(item) => item
                    .params()
                    .map_err(|error| DomainError::new(error.message().to_owned())),
                // No stored row means the documented platform policy governs
                // the subject; the domain defaults are exactly that policy.
                None => Ok(BillingPolicyParams::default()),
            }
        })
    }

    /// Account-owned enterprise service availability for team-plan traffic.
    ///
    /// Reads only the organization's Token Bank wallet and lot subledger. The
    /// policy (`acct_billing_policy`) is deliberately not consulted: postpaid,
    /// credit-line or overdraft modes cannot make a zero-Credit team plan pass
    /// this gate. Held funds are represented by `reserved_amount` on the lots
    /// (never spendable `remaining_amount`), so a balance that is entirely
    /// frozen/reserved yields zero usable Credits. Wallets that predate the lot
    /// subledger and have no lot rows keep the account admission API's legacy
    /// aggregate fallback (`available_amount` is already unreserved).
    fn team_service_credit_usable_points<'a>(
        &'a self,
        query: TeamServiceCreditQuery,
    ) -> GatewayBillingFuture<'a, i64> {
        Box::pin(async move {
            let wallet = sqlx::query(TEAM_TOKEN_BANK_WALLET_SQL)
                .bind(query.tenant_id)
                .bind(query.organization_id)
                .fetch_optional(&self.pool)
                .await
                .map_err(|error| {
                    DomainError::new(format!(
                        "failed to read the team Token Bank wallet: {error}"
                    ))
                })?;
            let Some(wallet) = wallet else {
                // No organization wallet means no account-owned usable Credits.
                return Ok(0);
            };
            let account_id = wallet.try_get::<i64, _>("id").map_err(|error| {
                DomainError::new(format!("failed to decode the team Token Bank wallet id: {error}"))
            })?;
            let available_amount = wallet
                .try_get::<i64, _>("available_amount")
                .map_err(|error| {
                    DomainError::new(format!(
                        "failed to decode the team Token Bank wallet balance: {error}"
                    ))
                })?;
            let lots = sqlx::query(TEAM_TOKEN_BANK_USABLE_LOT_SQL)
                .bind(query.tenant_id)
                .bind(account_id)
                .fetch_one(&self.pool)
                .await
                .map_err(|error| {
                    DomainError::new(format!(
                        "failed to read the team Token Bank lot availability: {error}"
                    ))
                })?;
            let lot_count = lots.try_get::<i64, _>("lot_count").map_err(|error| {
                DomainError::new(format!("failed to decode the team Token Bank lot count: {error}"))
            })?;
            if lot_count == 0 {
                return Ok(available_amount.max(0));
            }
            let usable_remaining = lots
                .try_get::<i64, _>("usable_remaining")
                .map_err(|error| {
                    DomainError::new(format!(
                        "failed to decode the team Token Bank usable Credits: {error}"
                    ))
                })?;
            Ok(usable_remaining.max(0))
        })
    }

    /// Re-reads the membership-owned team seat at completion. The adapter is
    /// read-only and uses the same canonical membership/IAM projection
    /// predicate as synchronous admission; no seat state is written here.
    fn current_team_seat_admission<'a>(
        &'a self,
        request: TeamSeatAdmissionRequest,
    ) -> GatewayBillingFuture<'a, TeamSeatAdmission> {
        Box::pin(async move {
            let resolver = sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::team_seat_admission::PostgresTeamSeatAdmissionResolver::new(self.pool.clone());
            resolver
                .admit(&request)
                .await
                .map_err(|error| DomainError::new(error.message()))
        })
    }

    /// Asks the account service whether the estimated charge may proceed.
    fn authorize_charge<'a>(
        &'a self,
        context: GatewayBillingContext,
        estimated: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, BillingAdmission> {
        let wallet_owner_type = match context.billing_owner {
            sdkwork_cloudrouter_router_service::domain::BillingOwnerKind::Organization => {
                "ORGANIZATION"
            }
            sdkwork_cloudrouter_router_service::domain::BillingOwnerKind::Personal => "USER",
        };
        let wallet_owner_id = context.wallet_owner_user_id();
        let api_key_id = context.api_key_id.map(|value| value.to_string());
        let policy_store = PostgresBillingPolicyStore::new(self.pool.clone());
        Box::pin(async move {
            let points = estimated.amount.parse::<i64>().map_err(|error| {
                DomainError::new(format!(
                    "estimated charge must be an integer point amount: {error}"
                ))
            })?;
            policy_store
                .evaluate_billing(&BillingAuthorizationQuery {
                    tenant_id: context.tenant_id.to_string(),
                    organization_id: Some(context.organization_id.to_string()),
                    owner_user_id: context.user_id.to_string(),
                    api_key_id,
                    estimated_points: points,
                    wallet_owner_type: Some(wallet_owner_type.to_owned()),
                    wallet_owner_id: Some(wallet_owner_id),
                })
                .await
                .map_err(|error| DomainError::new(error.message().to_owned()))
        })
    }
    fn settlement_mode(&self) -> GatewayBillingSettlementMode {
        self.settlement_mode
    }

    fn customer_settlement_mode<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, GatewayBillingSettlementMode> {
        Box::pin(async move {
            let row = sqlx::query_scalar::<_, Option<String>>(
                "SELECT metadata->>'settlementMode' FROM cloudrouter_pricing_plan WHERE tenant_id IN ($1, 0) AND organization_id IN ($2, 0) AND plan_code = $3 AND deleted_at IS NULL ORDER BY (tenant_id = $1) DESC, (organization_id = $2) DESC, effective_from DESC, id DESC LIMIT 1",
            )
            .bind(context.tenant_id)
            .bind(context.organization_id)
            .bind(&context.pricing_plan_code)
            .fetch_optional(&self.pool)
            .await
            .map_err(|error| DomainError::new(error.to_string()))?
            .flatten();
            let mode = parse_settlement_mode(row.as_deref(), self.settlement_mode)?;
            if mode == GatewayBillingSettlementMode::Asynchronous && !self.settlement_worker_enabled
            {
                return Err(DomainError::new(
                    "asynchronous billing requires an enabled usage settlement worker",
                ));
            }
            Ok(mode)
        })
    }

    fn customer_charge_mode<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, CustomerChargeMode> {
        Box::pin(async move {
            let row = sqlx::query_scalar::<_, Option<String>>(
                "SELECT metadata->>'chargeMode' FROM cloudrouter_pricing_plan WHERE tenant_id IN ($1, 0) AND organization_id IN ($2, 0) AND plan_code = $3 AND deleted_at IS NULL ORDER BY (tenant_id = $1) DESC, (organization_id = $2) DESC, effective_from DESC, id DESC LIMIT 1",
            )
            .bind(context.tenant_id)
            .bind(context.organization_id)
            .bind(&context.pricing_plan_code)
            .fetch_optional(&self.pool)
            .await
            .map_err(|error| DomainError::new(error.to_string()))?
            .flatten();
            parse_charge_mode(row.as_deref())
        })
    }

    /// Projects both plan modes from one `cloudrouter_pricing_plan` lookup.
    ///
    /// `customer_settlement_mode` and `customer_charge_mode` select the same row
    /// with the same predicate and ordering; only the projected JSON field
    /// differs. The precharge interceptor asks for both back to back on every
    /// billable open-api call, so resolving them together removes one round trip
    /// from the serial path before dispatch.
    fn customer_plan_modes<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, (GatewayBillingSettlementMode, CustomerChargeMode)> {
        Box::pin(async move {
            let (settlement, charge) = sqlx::query_as::<_, (Option<String>, Option<String>)>(
                "SELECT metadata->>'settlementMode', metadata->>'chargeMode' FROM cloudrouter_pricing_plan WHERE tenant_id IN ($1, 0) AND organization_id IN ($2, 0) AND plan_code = $3 AND deleted_at IS NULL ORDER BY (tenant_id = $1) DESC, (organization_id = $2) DESC, effective_from DESC, id DESC LIMIT 1",
            )
            .bind(context.tenant_id)
            .bind(context.organization_id)
            .bind(&context.pricing_plan_code)
            .fetch_optional(&self.pool)
            .await
            .map_err(|error| DomainError::new(error.to_string()))?
            .unwrap_or((None, None));
            let settlement_mode =
                parse_settlement_mode(settlement.as_deref(), self.settlement_mode)?;
            if settlement_mode == GatewayBillingSettlementMode::Asynchronous
                && !self.settlement_worker_enabled
            {
                return Err(DomainError::new(
                    "asynchronous billing requires an enabled usage settlement worker",
                ));
            }
            let charge_mode = parse_charge_mode(charge.as_deref())?;
            Ok((settlement_mode, charge_mode))
        })
    }

    fn load_cash_to_points_settings<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, RechargeSettingsModel> {
        Box::pin(async move {
            load_cash_to_points_settings(&self.pool, context.tenant_id, context.organization_id)
                .await
        })
    }

    fn precharge_hold<'a>(
        &'a self,
        context: GatewayBillingContext,
        amount: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, String> {
        Box::pin(async move { self.create_hold(&context, &amount).await })
    }

    fn settle_hold<'a>(
        &'a self,
        context: GatewayBillingContext,
        hold_id: String,
        actual: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move {
            if actual.amount == "0" {
                return self.release_hold_inner(&context, &hold_id).await;
            }
            if actual
                .amount
                .parse::<i128>()
                .map_or(true, |value| value <= 0)
            {
                return Err(DomainError::new(
                    "hold settlement amount must be a positive integer",
                ));
            }
            // Capture the actual amount and return the unused reservation in
            // ONE account transaction. The wallet history therefore contains a
            // single actual-consumption debit, never a provisional "消费" paired
            // with a later "返还". The previous release-then-append order had a
            // crash window: a released hold with a failed ledger append lost the
            // charge, and a retry could not tell whether the debit had happened.
            // The hold settle scope is idempotent on the consumption transaction
            // number, and the request hash includes the captured amount so a
            // retry with different pricing fails instead of silently replaying
            // the old amount.
            let transaction_no =
                format!("cloudrouter:{}:{}", context.request_id, CONSUMPTION_SUFFIX);
            let request_no = context.request_id.clone();
            let idempotency_key = transaction_no.clone();
            let command = SettleAccountHoldCommand::new(
                &context.tenant_id.to_string(),
                &hold_id,
                BUSINESS_TYPE,
                &transaction_no,
                &request_no,
                &idempotency_key,
            )
            .map_err(|error| DomainError::new(error.message().to_owned()))?
            .with_settled_amount(&actual.amount)
            .map_err(|error| DomainError::new(error.message().to_owned()))?;
            let request_hash_payload = format!(
                "{}|{}|{}|{}|{}|{}|{}",
                command.tenant_id,
                command.hold_id,
                command.business_type,
                command.transaction_no,
                command.request_no,
                command.idempotency_key,
                command.settled_amount.as_deref().unwrap_or_default(),
            );
            let hash = CommerceRequestHash::new(&sha256_hex(&request_hash_payload))
                .map_err(|error| DomainError::new(error.message().to_owned()))?;
            let account_store = Arc::clone(&self.account_store);
            let settled = retry_account_conflict(|| {
                let account_store = Arc::clone(&account_store);
                let command = command.clone();
                let hash = hash.clone();
                async move { account_store.settle_account_hold(command, hash).await }
            })
            .await;
            match settled {
                Ok(_) => Ok(()),
                Err(error) if hold_is_gone(error.message()) => {
                    // The hold expired (TTL sweep returned the frozen amount to
                    // available balance) or was already released. The provider
                    // call completed and its measured spend is real, so capture
                    // it as one postpaid debit instead of dropping the charge.
                    // Nothing was captured by the failed settle: the account
                    // repository runs status validation before any mutation and
                    // its idempotency replay (same transaction number, same
                    // amount) is checked first, so a retried invocation either
                    // replays this debit or reaches this branch again — never
                    // both.
                    tracing::warn!(
                        request_id = %context.request_id,
                        hold_id = %hold_id,
                        amount = %actual.amount,
                        "prepaid hold was no longer active at settlement; capturing the spend as a postpaid debit"
                    );
                    self.append(
                        &context,
                        &actual,
                        CommerceLedgerDirection::Debit,
                        EXPIRED_HOLD_CAPTURE_SUFFIX,
                    )
                    .await
                }
                Err(error) => Err(account_hold_error(error)),
            }
        })
    }

    fn release_hold<'a>(
        &'a self,
        context: GatewayBillingContext,
        hold_id: String,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move { self.release_hold_inner(&context, &hold_id).await })
    }

    fn precharge<'a>(
        &'a self,
        context: GatewayBillingContext,
        amount: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move {
            self.append(
                &context,
                &amount,
                CommerceLedgerDirection::Debit,
                "precharge",
            )
            .await
        })
    }

    fn charge_postpaid<'a>(
        &'a self,
        context: GatewayBillingContext,
        actual: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move {
            self.append(
                &context,
                &actual,
                CommerceLedgerDirection::Debit,
                "postpaid",
            )
            .await
        })
    }

    fn refund<'a>(
        &'a self,
        context: GatewayBillingContext,
        reserved: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move {
            self.append(
                &context,
                &reserved,
                CommerceLedgerDirection::Credit,
                "refund",
            )
            .await
        })
    }

    fn mark_usage_settled<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move {
            sqlx::query(
                r#"
                UPDATE ai_metering_usage
                SET settlement_status = 2,
                    settled_at = CURRENT_TIMESTAMP,
                    failure_code = NULL,
                    failure_message = NULL
                WHERE tenant_id = $1
                  AND organization_id = $2
                  AND request_id = $3
                  AND settlement_status = 0
                "#,
            )
            .bind(context.tenant_id)
            .bind(context.organization_id)
            .bind(&context.request_id)
            .execute(&self.pool)
            .await
            .map_err(|error| DomainError::new(error.to_string()))?;
            Ok(())
        })
    }

    /// Terminal "uncollected" marker for the overage part of a prepaid capture.
    ///
    /// The hold was captured (so the request owns a `consumption` ledger marker)
    /// but the difference could not be debited. Leaving the fact pending would
    /// make the async settlement worker treat the request as settled and drop
    /// the remainder silently. Status 4 removes it from the worker's retry set
    /// (0 pending / 3 retryable) and the failure code turns it into a visible
    /// receivable for operator collection. Facts already settled by a concurrent
    /// replay are not rewritten.
    fn mark_usage_uncollected<'a>(
        &'a self,
        context: GatewayBillingContext,
        reason: String,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async move {
            sqlx::query(
                r#"
                UPDATE ai_metering_usage
                SET settlement_status = 4,
                    failure_code = 'uncollected_overage',
                    failure_message = $1
                WHERE tenant_id = $2
                  AND organization_id = $3
                  AND request_id = $4
                  AND settlement_status IN (0, 3)
                "#,
            )
            .bind(truncate_message(&reason, 1024))
            .bind(context.tenant_id)
            .bind(context.organization_id)
            .bind(&context.request_id)
            .execute(&self.pool)
            .await
            .map_err(|error| DomainError::new(error.to_string()))?;
            Ok(())
        })
    }
}

/// Loads the active cash→points exchange settings for a tenant (platform
/// catalog fallback), the single source of the Token Bank points-per-currency
/// rates shared by recharge and usage billing.
async fn load_cash_to_points_settings(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<RechargeSettingsModel, DomainError> {
    let row = match load_cash_to_points_settings_row(pool, tenant_id, organization_id).await? {
        Some(row) => Some(row),
        None => {
            load_cash_to_points_settings_row(
                pool,
                platform_catalog_tenant_id(),
                PLATFORM_CATALOG_ORGANIZATION_ID,
            )
            .await?
        }
    };
    let currency_rates = row
        .as_ref()
        .and_then(|item| {
            item.try_get::<Option<serde_json::Value>, _>("currency_rates")
                .ok()
                .flatten()
        })
        .and_then(jsonb_string_map);
    let rate = row
        .as_ref()
        .and_then(|item| item.try_get::<Option<String>, _>("rate").ok().flatten());
    let base_currency_code = row.as_ref().and_then(|item| {
        item.try_get::<Option<String>, _>("base_currency_code")
            .ok()
            .flatten()
    });
    parse_recharge_settings_model(
        rate.as_deref(),
        base_currency_code.as_deref(),
        currency_rates,
    )
}

async fn load_cash_to_points_settings_row(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<Option<sqlx::postgres::PgRow>, DomainError> {
    let row = sqlx::query(
        r#"
        SELECT
            rule.rate AS rate,
            rule.base_currency_code AS base_currency_code,
            COALESCE(
                jsonb_object_agg(rate_row.currency_code, rate_row.rate)
                    FILTER (WHERE rate_row.currency_code IS NOT NULL),
                '{}'::jsonb
            ) AS currency_rates
        FROM commerce_exchange_rule rule
        LEFT JOIN commerce_exchange_currency_rate rate_row
            ON rate_row.rule_id = rule.id
        WHERE rule.tenant_id = $1::text
          AND rule.organization_id = $2::text
          AND LOWER(rule.source_asset_type) = 'cash'
          AND LOWER(rule.target_asset_type) = 'points'
          AND rule.status = 'active'
        GROUP BY rule.id
        ORDER BY
            CASE
                WHEN rule.rule_no = $3 THEN 0
                ELSE 1
            END ASC,
            rule.updated_at DESC,
            rule.id DESC
        LIMIT 1
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(CASH_TO_POINTS_RULE_NO)
    .fetch_optional(pool)
    .await
    .map_err(|error| DomainError::new(error.to_string()))?;
    Ok(row)
}

fn platform_catalog_tenant_id() -> i64 {
    std::env::var(ENV_PLATFORM_CATALOG_TENANT_ID)
        .ok()
        .and_then(|value| value.trim().parse::<i64>().ok())
        .filter(|value| *value > 0)
        .unwrap_or(DEFAULT_PLATFORM_CATALOG_TENANT_ID)
}

/// Maps an account-store hold rejection onto a [`DomainError`] while
/// **preserving the insufficient-balance classification**.
///
/// The account repository reports a shortfall as
/// `CommerceServiceErrorKind::InsufficientBalance`. Collapsing that into a plain
/// `DomainError::new(..)` (which defaults to `DomainErrorKind::System`) is what
/// previously turned "your wallet cannot cover this call" into an opaque
/// upstream failure: the router lost the reason at the error boundary, the
/// gateway stamped `failedStage: dispatch_failed`, and users were told the
/// upstream service was broken with no path to recharge. Classifying by type
/// here is what lets the 402 surface carry a funding action.
fn account_hold_error(error: CommerceServiceError) -> DomainError {
    let message = error.message().to_owned();
    if matches!(error.kind(), CommerceServiceErrorKind::InsufficientBalance) {
        return DomainError::insufficient_balance(message);
    }
    DomainError::new(message)
}

/// Whether an account-domain hold rejection means the hold no longer exists in
/// a capturable state.
///
/// The account repository has two distinct messages for that one condition:
/// a status sweep marked the hold `expired`/`released` ("not in held status"),
/// or the settle request itself observed `expires_at` in the past ("hold has
/// expired and cannot be settled or released"). Both mean the frozen amount is
/// already back in available balance, so the caller can capture the real spend
/// through the ledger instead of losing it. Anything else (insufficient balance,
/// amount validation, storage failure) must stay an error.
fn hold_is_gone(message: &str) -> bool {
    let message = message.to_ascii_lowercase();
    message.contains("not in held status") || message.contains("hold has expired")
}

/// `ai_metering_usage.failure_message` is constrained to 1024 characters. The
/// account error text can be longer, and a rejected UPDATE must not hide the
/// receivable marker it is trying to write.
fn truncate_message(message: &str, max_chars: usize) -> String {
    message.chars().take(max_chars).collect()
}

fn jsonb_string_map(value: serde_json::Value) -> Option<BTreeMap<String, String>> {
    let object = value.as_object()?;
    let mut map = BTreeMap::new();
    for (key, value) in object {
        map.insert(
            key.clone(),
            value
                .as_str()
                .map(str::to_owned)
                .or_else(|| value.as_number().map(|number| number.to_string()))
                .unwrap_or_default(),
        );
    }
    Some(map)
}

fn sha256_hex(value: &str) -> String {
    use sha2::{Digest, Sha256};
    let mut digest = Sha256::new();
    digest.update(value.as_bytes());
    format!("{:x}", digest.finalize())
}

fn parse_settlement_mode(
    value: Option<&str>,
    fallback: GatewayBillingSettlementMode,
) -> Result<GatewayBillingSettlementMode, DomainError> {
    match value.map(str::trim).filter(|value| !value.is_empty()) {
        Some(value)
            if value.eq_ignore_ascii_case("async")
                || value.eq_ignore_ascii_case("asynchronous") =>
        {
            Ok(GatewayBillingSettlementMode::Asynchronous)
        }
        Some(value)
            if value.eq_ignore_ascii_case("sync") || value.eq_ignore_ascii_case("synchronous") =>
        {
            Ok(GatewayBillingSettlementMode::Synchronous)
        }
        Some(_) => Err(DomainError::new("invalid billing settlement mode")),
        None => Ok(fallback),
    }
}

fn parse_charge_mode(value: Option<&str>) -> Result<CustomerChargeMode, DomainError> {
    match value.map(str::trim).filter(|value| !value.is_empty()) {
        Some(value) if value.eq_ignore_ascii_case("postpaid") => Ok(CustomerChargeMode::Postpaid),
        Some(value)
            if value.eq_ignore_ascii_case("prepaid")
                || value.eq_ignore_ascii_case("prepaid_adjustment")
                || value.eq_ignore_ascii_case("prepaid-adjustment") =>
        {
            Ok(CustomerChargeMode::PrepaidAdjustment)
        }
        Some(_) => Err(DomainError::new("invalid billing charge mode")),
        None => Ok(CustomerChargeMode::PrepaidAdjustment),
    }
}

const DEFAULT_PREPAY_HOLD_TTL_SECONDS: i64 = 30 * 60;
const MIN_PREPAY_HOLD_TTL_SECONDS: i64 = 60;
const MAX_PREPAY_HOLD_TTL_SECONDS: i64 = 24 * 60 * 60;

/// Hold lifetime for synchronous prepaid requests. A fixed 30 minutes fails
/// settlement for long-running streams and background-like work; operators can
/// raise it via `SDKWORK_CLOUDROUTER_PREPAY_HOLD_TTL_SECONDS` within the clamp.
fn prepay_hold_ttl() -> Duration {
    prepay_hold_ttl_from_value(
        std::env::var("SDKWORK_CLOUDROUTER_PREPAY_HOLD_TTL_SECONDS")
            .ok()
            .as_deref(),
    )
}

fn prepay_hold_ttl_from_value(value: Option<&str>) -> Duration {
    let seconds = value
        .and_then(|value| value.trim().parse::<i64>().ok())
        .filter(|seconds| {
            (MIN_PREPAY_HOLD_TTL_SECONDS..=MAX_PREPAY_HOLD_TTL_SECONDS).contains(seconds)
        })
        .unwrap_or(DEFAULT_PREPAY_HOLD_TTL_SECONDS);
    Duration::seconds(seconds)
}

#[cfg(test)]
mod tests {
    use super::{
        hold_is_gone, parse_charge_mode, parse_settlement_mode, prepay_hold_ttl_from_value,
        retry_account_conflict, truncate_message, ACCOUNT_CONFLICT_ATTEMPTS,
        EXPIRED_HOLD_CAPTURE_SUFFIX,
    };
    use chrono::Duration;
    use sdkwork_account_service::CreateAccountHoldCommand;
    use sdkwork_cloudrouter_router_service::ports::{
        CustomerChargeMode, GatewayBillingContext, GatewayBillingSettlementMode,
    };
    use sdkwork_contract_service::{CommerceAccountAssetType, CommerceMoney, CommerceServiceError};
    use std::sync::atomic::{AtomicU32, Ordering};

    /// The account repository reports a lost optimistic version race as
    /// `Conflict`; that is the only rejection a replay can resolve. A shortfall
    /// or a validation failure is terminal, so retrying it would only delay the
    /// caller's actionable 402.
    #[tokio::test]
    async fn conflict_retry_replays_only_lost_version_races() {
        let attempts = AtomicU32::new(0);
        let value = retry_account_conflict(|| {
            let attempt = attempts.fetch_add(1, Ordering::SeqCst);
            async move {
                if attempt < 2 {
                    Err(CommerceServiceError::conflict(
                        "commerce account balance update was not applied atomically",
                    ))
                } else {
                    Ok("hold-uuid")
                }
            }
        })
        .await
        .expect("a replayed conflict resolves");
        assert_eq!("hold-uuid", value);
        assert_eq!(
            3,
            attempts.load(Ordering::SeqCst),
            "two replays then success"
        );

        let shortfall_attempts = AtomicU32::new(0);
        let error = retry_account_conflict(|| {
            shortfall_attempts.fetch_add(1, Ordering::SeqCst);
            async move {
                Err::<(), _>(CommerceServiceError::insufficient_balance(
                    "insufficient available balance for hold",
                ))
            }
        })
        .await
        .expect_err("a shortfall stays an error");
        assert!(matches!(
            error.kind(),
            sdkwork_contract_service::CommerceServiceErrorKind::InsufficientBalance
        ));
        assert_eq!(
            1,
            shortfall_attempts.load(Ordering::SeqCst),
            "a terminal rejection must not be replayed"
        );

        // An idempotency-key drift is also a `Conflict`, but it is terminal: no
        // replay can make a different payload match the stored hash.
        let drift_attempts = AtomicU32::new(0);
        let drift = retry_account_conflict(|| {
            drift_attempts.fetch_add(1, Ordering::SeqCst);
            async move {
                Err::<(), _>(CommerceServiceError::conflict(
                    "idempotency key was used with a different request hash",
                ))
            }
        })
        .await
        .expect_err("an idempotency drift stays an error");
        assert!(matches!(
            drift.kind(),
            sdkwork_contract_service::CommerceServiceErrorKind::Conflict
        ));
        assert_eq!(
            1,
            drift_attempts.load(Ordering::SeqCst),
            "idempotency drift must not be replayed"
        );
    }

    /// A persistently hot wallet must not turn one request into an unbounded
    /// retry storm: the loop stops at the documented attempt budget and still
    /// reports the conflict so the caller can fail closed.
    #[tokio::test]
    async fn conflict_retry_is_bounded_and_keeps_the_last_error() {
        let attempts = AtomicU32::new(0);
        let error = retry_account_conflict(|| {
            attempts.fetch_add(1, Ordering::SeqCst);
            async move {
                Err::<(), _>(CommerceServiceError::conflict(
                    "commerce account balance update was not applied atomically",
                ))
            }
        })
        .await
        .expect_err("an exhausted retry budget surfaces the conflict");
        assert!(matches!(
            error.kind(),
            sdkwork_contract_service::CommerceServiceErrorKind::Conflict
        ));
        assert_eq!(
            ACCOUNT_CONFLICT_ATTEMPTS,
            attempts.load(Ordering::SeqCst),
            "the retry budget bounds every account mutation"
        );
    }

    /// The two account-domain messages that mean "there is nothing to capture".
    /// Both must route the measured spend to the ledger fallback instead of
    /// dropping it; every other rejection must keep failing.
    #[test]
    fn gone_hold_classification_covers_expiry_and_release_only() {
        for message in [
            "hold is not in held status",
            "hold has expired and cannot be settled or released",
            "HOLD IS NOT IN HELD STATUS",
        ] {
            assert!(hold_is_gone(message), "{message:?} must classify as gone");
        }
        for message in [
            "insufficient account balance",
            "settled_amount exceeds the hold amount",
            "settled_amount must be a positive amount",
            "hold settle exceeds frozen balance",
            "commerce account balance update was not applied atomically",
            "",
        ] {
            assert!(
                !hold_is_gone(message),
                "{message:?} must not be treated as a gone hold"
            );
        }
        // The fallback debit owns a request-scoped suffix that cannot collide
        // with the hold settle (`consumption`) or a genuine overage debit
        // (`postpaid`) from the same request.
        assert_eq!("hold-expired-capture", EXPIRED_HOLD_CAPTURE_SUFFIX);
    }

    /// The usage-fact failure message column is `string(1024)`; a longer account
    /// error must be truncated by characters (not bytes) so a multi-byte
    /// message cannot overflow the column and hide the receivable marker.
    #[test]
    fn uncollected_reason_is_truncated_to_the_usage_fact_column_width() {
        let short = "overage debit failed: insufficient account balance";
        assert_eq!(short, truncate_message(short, 1024));

        let long = "错".repeat(2_000);
        let truncated = truncate_message(&long, 1_024);
        assert_eq!(1_024, truncated.chars().count());
        assert_eq!(2_000, long.chars().count());
    }

    #[test]
    fn prepay_hold_ttl_is_configurable_and_bounded() {
        assert_eq!(Duration::seconds(30 * 60), prepay_hold_ttl_from_value(None));
        assert_eq!(
            Duration::seconds(90 * 60),
            prepay_hold_ttl_from_value(Some("5400"))
        );
        assert_eq!(
            Duration::seconds(30 * 60),
            prepay_hold_ttl_from_value(Some("10"))
        );
        assert_eq!(
            Duration::seconds(30 * 60),
            prepay_hold_ttl_from_value(Some("999999"))
        );
        assert_eq!(
            Duration::seconds(30 * 60),
            prepay_hold_ttl_from_value(Some("not-a-number"))
        );
    }

    #[test]
    fn billing_mode_parsers_accept_supported_aliases_and_reject_unknown_values() {
        assert_eq!(
            Ok(CustomerChargeMode::PrepaidAdjustment),
            parse_charge_mode(Some("prepaid_adjustment"))
        );
        assert_eq!(
            Ok(CustomerChargeMode::Postpaid),
            parse_charge_mode(Some("POSTPAID"))
        );
        assert!(parse_charge_mode(Some("wallet")).is_err());
        assert_eq!(
            Ok(GatewayBillingSettlementMode::Asynchronous),
            parse_settlement_mode(Some("async"), GatewayBillingSettlementMode::Synchronous)
        );
        assert!(
            parse_settlement_mode(Some("eventual"), GatewayBillingSettlementMode::Synchronous)
                .is_err()
        );
        assert_eq!(
            Ok(GatewayBillingSettlementMode::Synchronous),
            parse_settlement_mode(None, GatewayBillingSettlementMode::Synchronous)
        );
    }

    /// Regression: `create_hold` must pass a numeric int64 source id to the
    /// account repository. Passing the request id (UUID) previously failed in
    /// `parse_subject_i64` with "source_id must be a valid int64", surfacing as
    /// gateway 50201 `dispatch_failed` on `/v1/chat/completions`. This mirrors
    /// the exact `CreateAccountHoldCommand` construction used by `create_hold`.
    #[test]
    fn precharge_hold_source_id_is_numeric_user_id() {
        use sdkwork_cloudrouter_router_service::domain::BillingOwnerKind;
        let context = GatewayBillingContext {
            tenant_id: 100_001,
            organization_id: 0,
            user_id: 42,
            api_key_id: Some(101),
            request_id: "fe6bec23-7be1-47f0-a9b1-8f335f9ed036".to_owned(),
            pricing_plan_code: "standard".to_owned(),
            billing_owner: BillingOwnerKind::Personal,
        };
        let business_no = format!("cloudrouter:{}:precharge", context.request_id);
        let command = CreateAccountHoldCommand::new(
            &context.tenant_id.to_string(),
            Some(&context.organization_id.to_string()),
            "acct-1",
            &context.wallet_owner_user_id(),
            CommerceAccountAssetType::TokenBank,
            CommerceMoney::new("100").expect("valid money"),
            "gateway_invocation_billing",
            &business_no,
            "gateway",
            // Must mirror gateway_billing_account.rs::create_hold: source_id is
            // the numeric user id, never the UUID request id.
            &context.user_id.to_string(),
            &business_no,
            &business_no,
            Some("2099-01-01T00:00:00Z"),
        )
        .expect("valid hold command")
        .with_account_subject(context.wallet_owner_type(), "GENERAL");
        assert_eq!("42", command.source_id);
        assert!(command.source_id.parse::<i64>().is_ok());
        // 个人主体：钱包属主 = 用户 id，owner_type = USER。
        assert_eq!("42", command.owner_user_id);
        assert_eq!("USER", command.owner_type.as_deref().unwrap_or("USER"));
    }

    /// 团队计费主体：钱包属主切换为组织（owner_type=ORGANIZATION，
    /// owner_user_id=组织 id），source_id 仍为实际成员 user id。
    #[test]
    fn precharge_hold_wallet_owner_switches_to_organization_for_team_billing() {
        use sdkwork_cloudrouter_router_service::domain::BillingOwnerKind;
        let context = GatewayBillingContext {
            tenant_id: 100_001,
            organization_id: 3001,
            user_id: 42,
            api_key_id: Some(102),
            request_id: "fe6bec23-7be1-47f0-a9b1-8f335f9ed037".to_owned(),
            pricing_plan_code: "standard".to_owned(),
            billing_owner: BillingOwnerKind::Organization,
        };
        assert_eq!("3001", context.wallet_owner_user_id());
        assert_eq!("ORGANIZATION", context.wallet_owner_type());
        let business_no = format!("cloudrouter:{}:precharge", context.request_id);
        let command = CreateAccountHoldCommand::new(
            &context.tenant_id.to_string(),
            Some(&context.organization_id.to_string()),
            "acct-team",
            &context.wallet_owner_user_id(),
            CommerceAccountAssetType::TokenBank,
            CommerceMoney::new("100").expect("valid money"),
            "gateway_invocation_billing",
            &business_no,
            "gateway",
            &context.user_id.to_string(),
            &business_no,
            &business_no,
            Some("2099-01-01T00:00:00Z"),
        )
        .expect("valid hold command")
        .with_account_subject(context.wallet_owner_type(), "GENERAL");
        assert_eq!("3001", command.owner_user_id);
        assert_eq!(Some("ORGANIZATION".to_owned()), command.owner_type);
        // source_id 保留实际成员，审计可追溯到人。
        assert_eq!("42", command.source_id);
    }

    #[test]
    fn team_credit_query_reads_live_unreserved_account_owned_lots() {
        use super::{TEAM_TOKEN_BANK_USABLE_LOT_SQL, TEAM_TOKEN_BANK_WALLET_SQL};
        assert!(TEAM_TOKEN_BANK_WALLET_SQL.contains("FROM acct_account"));
        assert!(TEAM_TOKEN_BANK_WALLET_SQL.contains("owner_type = 'ORGANIZATION'"));
        assert!(TEAM_TOKEN_BANK_WALLET_SQL.contains("owner_id = $2"));
        assert!(TEAM_TOKEN_BANK_WALLET_SQL.contains("asset_code = 'token_bank'"));
        assert!(TEAM_TOKEN_BANK_WALLET_SQL.contains("account_purpose = 'GENERAL'"));
        assert!(TEAM_TOKEN_BANK_USABLE_LOT_SQL.contains("FROM acct_token_bank_lot"));
        assert!(TEAM_TOKEN_BANK_USABLE_LOT_SQL.contains("status = 1"));
        assert!(TEAM_TOKEN_BANK_USABLE_LOT_SQL.contains("remaining_amount > 0"));
        assert!(
            TEAM_TOKEN_BANK_USABLE_LOT_SQL.contains("expires_at IS NULL OR expires_at > now()")
        );
        // remaining_amount is the unreserved part of a lot; reserved_amount is
        // held/frozen and therefore never counted as usable.
        assert!(!TEAM_TOKEN_BANK_USABLE_LOT_SQL.contains("reserved_amount"));
        // The funding policy must never participate in team service availability:
        // postpaid/credit-line cannot bypass zero usable Credits.
        assert!(!TEAM_TOKEN_BANK_USABLE_LOT_SQL.contains("acct_billing_policy"));
        assert!(!TEAM_TOKEN_BANK_WALLET_SQL.contains("acct_billing_policy"));
    }
}
