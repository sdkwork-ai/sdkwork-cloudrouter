//! SQLx implementation of the relay recharge store.
//!
//! The catalog and orders are owned by the commerce domain; this adapter maps
//! the wallet-facing `sdkwork-order` recharge API onto the relay recharge port
//! exposed by `sdkwork-cloudrouter-router-service`. It lives in its own
//! repository crate so the service layer keeps depending on ports only and the
//! composition root injects this implementation (RUST_CODE_SPEC composition
//! rule).
//!
//! The relay's public `orderId` is the order number the caller can poll with
//! the same API key; internal order ids never leave the commerce domain.
//!
//! # Credited asset
//!
//! A relay recharge funds **Token Bank** (Compute Credits), never Membership
//! Points: `/v1/recharge/balance` reports the key owner's Token Bank wallet and
//! relay usage is settled against that same wallet
//! (`sdkwork-cloudrouter-edge-runtime::gateway_balance_account`). Creating a
//! `points_recharge` order here credited an account the key can never spend, so
//! a paid relay recharge left the Compute Credits balance unchanged. Orders are
//! therefore created as `token_bank_recharge` account-value orders, whose grants
//! the server prices from the recharge package/exchange rule.

use std::sync::Arc;

use sdkwork_cloudrouter_router_service::api::{
    OpenRechargeCatalog, OpenRechargeFuture, OpenRechargeOrderCommand, OpenRechargeStore,
    OpenRechargeStoreError, OpenRechargeSubject, RechargeOption, RechargeOrder,
};
use sdkwork_cloudrouter_upstream_recharge::MAX_RECHARGE_AMOUNT;
use sdkwork_contract_service::CommerceMoney;
use sdkwork_order_repository_sqlx::PostgresCommerceRechargeStore;
use sdkwork_order_service::{
    AccountValueAssetCode, AccountValueOrderSubject, CheckoutStatusQuery,
    CreateAccountRechargeOrderCommand, RechargePackageListQuery, RechargeSettingsQuery,
};
use sdkwork_utils_rust::{add_minutes, format_datetime, now, uuid};

/// Catalog page size: the recharge sheet is a bounded package list.
const MAX_CATALOG_PACKAGES: i64 = 100;
/// Payment window, mirroring the order domain's default expiry.
const ORDER_EXPIRE_MINUTES: i64 = 30;
/// Order subject every relay recharge is created under. It fixes the credited
/// asset to Token Bank, so a relay recharge can only fund what the balance
/// endpoint reports and what API-key usage is billed against.
const ORDER_SUBJECT: AccountValueOrderSubject = AccountValueOrderSubject::TokenBankRecharge;
/// Machine unit the relay advertises for its recharge package catalog. It
/// matches the `unit` the balance endpoint reports for the same asset.
const CATALOG_UNIT: &str = "TOKEN_BANK";
/// Account ledger scale: one whole Compute Credit is one million micro units.
const MICRO_UNITS_PER_CREDIT: i64 = 1_000_000;

/// SQLx-backed relay recharge store over the federated commerce pool.
#[derive(Clone)]
pub struct PostgresOpenRechargeStore {
    commerce: Arc<PostgresCommerceRechargeStore>,
}

impl PostgresOpenRechargeStore {
    /// Builds the store over the shared commerce pool.
    pub fn new(pool: sqlx::PgPool) -> Self {
        Self {
            commerce: Arc::new(PostgresCommerceRechargeStore::new(pool)),
        }
    }

    fn validation(message: impl Into<String>) -> OpenRechargeStoreError {
        OpenRechargeStoreError::Validation(message.into())
    }
}

fn store_error(prefix: &str, error: impl std::fmt::Debug) -> OpenRechargeStoreError {
    // `CommerceServiceError` implements `Debug` but not `Display`; the debug
    // form carries the domain kind and message without leaking request bodies.
    OpenRechargeStoreError::Unavailable(format!("{prefix}: {error:?}"))
}

/// Converts a major-unit decimal string (`10.50`) to canonical minor units
/// (`1050`) without floating point arithmetic.
fn major_to_minor(amount: &str) -> Result<String, OpenRechargeStoreError> {
    let raw = amount.trim().replace(',', "");
    let mut parts = raw.split('.');
    let whole = parts.next().unwrap_or_default();
    let fraction = parts.next().unwrap_or_default();
    if parts.next().is_some()
        || whole.is_empty()
        || !whole.chars().all(|character| character.is_ascii_digit())
        || !fraction.chars().all(|character| character.is_ascii_digit())
        || fraction.len() > 2
    {
        return Err(PostgresOpenRechargeStore::validation(format!(
            "amount must be a decimal number with at most two fraction digits: {amount}"
        )));
    }
    let whole = whole.trim_start_matches('0');
    let whole = if whole.is_empty() { "0" } else { whole };
    let mut padded = fraction.to_owned();
    while padded.len() < 2 {
        padded.push('0');
    }
    let minor = format!("{whole}{padded}")
        .trim_start_matches('0')
        .to_owned();
    let minor = if minor.is_empty() {
        "0".to_owned()
    } else {
        minor
    };
    Ok(minor)
}

/// Converts a stored minor-unit amount to the major-unit wire string the
/// recharge contract exchanges. Rows that already carry a decimal point are
/// legacy major values and are returned canonically.
fn minor_to_major(amount: &str) -> String {
    let raw = amount.trim();
    if raw.contains('.') {
        return raw.to_owned();
    }
    let Ok(minor) = raw.parse::<i64>() else {
        return raw.to_owned();
    };
    let sign = if minor < 0 { "-" } else { "" };
    let absolute = minor.unsigned_abs();
    format!("{sign}{}.{:02}", absolute / 100, absolute % 100)
}

impl OpenRechargeStore for PostgresOpenRechargeStore {
    fn list_catalog<'a>(
        &'a self,
        subject: &'a OpenRechargeSubject,
    ) -> OpenRechargeFuture<'a, OpenRechargeCatalog> {
        Box::pin(async move {
            let page = self
                .commerce
                .list_recharge_packages(catalog_query(subject)?)
                .await
                .map_err(|error| store_error("failed to load recharge packages", error))?;
            let settings = self
                .commerce
                .load_recharge_settings(settings_query(subject)?)
                .await
                .map_err(|error| store_error("failed to load recharge settings", error))?;
            let currency_code = page
                .items
                .first()
                .map(|item| item.currency_code.clone())
                .unwrap_or_else(|| settings.base_currency_code.clone());
            let items = page
                .items
                .into_iter()
                .map(|item| RechargeOption {
                    package_id: item.id,
                    // The catalog owns no localized package name; the granted
                    // credits are the language-neutral label the UI renders with
                    // the relay's `pointsUnit`.
                    label: credits_label(item.grant_amount),
                    points: item.points,
                    bonus_points: item.bonus_points,
                    grant_amount: item.grant_amount,
                    price_amount: minor_to_major(item.price_amount.as_str()),
                    currency_code: item.currency_code,
                    recommended: false,
                })
                .collect();
            Ok(OpenRechargeCatalog {
                items,
                currency_code,
                // The asset label must match what `/v1/recharge/balance`
                // reports for the same wallet, otherwise a downstream console
                // renders one asset and recharges another.
                points_unit: CATALOG_UNIT.to_owned(),
                custom_amount_supported: true,
                min_amount: Some("0.01".to_owned()),
                max_amount: Some("10000.00".to_owned()),
                agreement: String::new(),
            })
        })
    }

    fn create_order<'a>(
        &'a self,
        command: OpenRechargeOrderCommand,
    ) -> OpenRechargeFuture<'a, RechargeOrder> {
        Box::pin(async move {
            let subject = command.subject;
            let packages = self
                .commerce
                .list_recharge_packages(catalog_query(&subject)?)
                .await
                .map_err(|error| store_error("failed to resolve the recharge package", error))?;
            let settings = self
                .commerce
                .load_recharge_settings(settings_query(&subject)?)
                .await
                .map_err(|error| store_error("failed to load recharge settings", error))?;
            let (amount, currency_code) = match (
                command.package_id.as_deref(),
                command.amount.as_deref(),
            ) {
                (Some(package_id), None) => {
                    let package = packages
                        .items
                        .iter()
                        .find(|item| item.id == package_id)
                        .ok_or_else(|| {
                            OpenRechargeStoreError::NotFound(format!(
                                "recharge package {package_id} was not found"
                            ))
                        })?;
                    (
                        package.price_amount.clone(),
                        package.currency_code.clone(),
                    )
                }
                (None, Some(amount)) => {
                    let amount_minor = major_to_minor(amount)?;
                    validate_custom_amount_ceiling(&amount_minor)?;
                    let amount = CommerceMoney::new(&amount_minor)
                        .map_err(|error| store_error("invalid recharge amount", error))?;
                    (amount, settings.base_currency_code.clone())
                }
                _ => {
                    return Err(PostgresOpenRechargeStore::validation(
                        "one of packageId or amount is required",
                    ))
                }
            };
            let token = uuid().replace('-', "");
            let requested_at = format_datetime(now(), None);
            let expire_at = format_datetime(add_minutes(now(), ORDER_EXPIRE_MINUTES), None);
            let order_no = format!("RC{}", &token[..24]);
            let out_trade_no = format!("RECHARGE{}", &token[..24]);
            let package_id = command.package_id.clone();
            // Token Bank grants are server-priced (a client-supplied grant would
            // let a tampered request mint credits). The pricing call also
            // validates that a package purchase pays the catalog price.
            let pricing = self
                .commerce
                .resolve_account_value_grant_amount(
                    &subject.tenant_id,
                    subject.organization_id.as_deref(),
                    ORDER_SUBJECT.as_str(),
                    &amount,
                    &currency_code,
                    package_id.as_deref(),
                    None,
                )
                .await
                .map_err(|error| store_error("failed to price the recharge order", error))?;
            // The catalog owns the payable price for catalog-priced subjects;
            // replacing the request amount here keeps a tampered client from
            // underpaying for a fixed grant.
            let amount = pricing.payable_amount.unwrap_or(amount);
            let currency_code = pricing
                .payable_currency_code
                .unwrap_or(currency_code);
            let order_command = build_order_command(OrderCommandParts {
                tenant_id: &subject.tenant_id,
                organization_id: subject.organization_id.as_deref(),
                owner_user_id: &subject.user_id,
                amount,
                currency_code: &currency_code,
                grant_amount: pricing.grant_amount,
                package_id: package_id.as_deref(),
                token: &token,
                order_no: &order_no,
                out_trade_no: &out_trade_no,
                requested_at: &requested_at,
                expire_at: &expire_at,
                idempotency_key: command
                    .idempotency_key
                    .as_deref()
                    .unwrap_or(order_no.as_str()),
            })?;
            let outcome = self
                .commerce
                .create_account_recharge_order(order_command)
                .await
                .map_err(|error| store_error("failed to create the recharge order", error))?;
            let points = micro_credits(&outcome.grant_amount)?;
            Ok(RechargeOrder {
                order_id: outcome.order_no.clone(),
                order_no: outcome.order_no,
                out_trade_no: outcome.out_trade_no,
                amount: minor_to_major(outcome.amount.as_str()),
                currency_code: outcome.currency_code,
                points,
                status: normalize_status(&outcome.status),
                next_action: outcome.next_action,
                cashier_url: outcome.cashier_url,
                qr_code_payload: outcome.qr_code_payload,
                expires_at: expire_at,
                paid_at: None,
                created_at: requested_at,
            })
        })
    }

    fn retrieve_order<'a>(
        &'a self,
        subject: &'a OpenRechargeSubject,
        order_id: &'a str,
    ) -> OpenRechargeFuture<'a, Option<RechargeOrder>> {
        Box::pin(async move {
            let query = CheckoutStatusQuery::new(
                &subject.tenant_id,
                subject.organization_id.as_deref(),
                &subject.user_id,
                order_id,
            )
            .map_err(|error| store_error("recharge order query rejected", error))?;
            let snapshot = self
                .commerce
                .load_checkout_status(query)
                .await
                .map_err(|error| store_error("failed to load the recharge order", error))?;
            Ok(snapshot.map(|snapshot| RechargeOrder {
                order_id: snapshot.order_no.clone(),
                order_no: snapshot.order_no,
                out_trade_no: snapshot.out_trade_no,
                amount: minor_to_major(snapshot.amount.as_str()),
                currency_code: snapshot.currency_code,
                points: snapshot.points,
                status: normalize_status(&snapshot.status),
                next_action: snapshot.next_action,
                cashier_url: snapshot.cashier_url,
                qr_code_payload: snapshot.qr_code_payload,
                expires_at: snapshot.expires_at,
                paid_at: Some(snapshot.paid_at).filter(|value| !value.trim().is_empty()),
                created_at: snapshot.created_at,
            }))
        })
    }
}

fn catalog_query(
    subject: &OpenRechargeSubject,
) -> Result<RechargePackageListQuery, OpenRechargeStoreError> {
    RechargePackageListQuery::new(
        &subject.tenant_id,
        subject.organization_id.as_deref(),
        Some(1),
        Some(MAX_CATALOG_PACKAGES),
    )
    .map_err(|error| store_error("recharge catalog query rejected", error))
}

/// Inputs of one relay recharge order, already priced and resolved.
struct OrderCommandParts<'a> {
    tenant_id: &'a str,
    organization_id: Option<&'a str>,
    owner_user_id: &'a str,
    amount: CommerceMoney,
    currency_code: &'a str,
    grant_amount: CommerceMoney,
    package_id: Option<&'a str>,
    token: &'a str,
    order_no: &'a str,
    out_trade_no: &'a str,
    requested_at: &'a str,
    expire_at: &'a str,
    idempotency_key: &'a str,
}

/// Builds the Token Bank account-value order command the commerce domain owns.
///
/// Kept pure and separate from the store calls so the subject/asset/grant
/// contract can be asserted without a database: a relay recharge must always be
/// a `token_bank_recharge` order granting the server-priced amount to the
/// `token_bank` asset.
fn build_order_command(
    parts: OrderCommandParts<'_>,
) -> Result<CreateAccountRechargeOrderCommand, OpenRechargeStoreError> {
    let target_asset = ORDER_SUBJECT.fixed_target_asset().ok_or_else(|| {
        OpenRechargeStoreError::Internal(
            "token bank recharge subject must fix the token_bank asset".to_owned(),
        )
    })?;
    if target_asset != AccountValueAssetCode::TokenBank {
        return Err(OpenRechargeStoreError::Internal(
            "relay recharge must credit the token_bank asset".to_owned(),
        ));
    }
    Ok(CreateAccountRechargeOrderCommand {
        amount: parts.amount,
        client_request_no: Some("open_api_recharge".to_owned()),
        currency_code: parts.currency_code.trim().to_ascii_uppercase(),
        expire_at: parts.expire_at.to_owned(),
        grant_amount: parts.grant_amount,
        idempotency_key: parts.idempotency_key.to_owned(),
        order_id: format!("order-{}", parts.token),
        order_item_id: format!("order-item-{}", parts.token),
        order_no: parts.order_no.to_owned(),
        organization_id: parts.organization_id.map(str::to_owned),
        owner_user_id: parts.owner_user_id.to_owned(),
        package_id: parts.package_id.map(str::to_owned),
        plan_code: None,
        plan_period: None,
        requested_at: parts.requested_at.to_owned(),
        subject: ORDER_SUBJECT,
        target_asset,
        tenant_id: parts.tenant_id.to_owned(),
        out_trade_no: parts.out_trade_no.to_owned(),
    })
}

/// Rejects a custom amount above the relay contract's published ceiling.
///
/// The catalog advertises [`MAX_RECHARGE_AMOUNT`]. The administrative client
/// validates it, but a custom Open API caller does not pass through that client,
/// so the store must enforce it before an arbitrarily large order reaches the
/// grant math.
fn validate_custom_amount_ceiling(amount_minor: &str) -> Result<(), OpenRechargeStoreError> {
    let ceiling_major = MAX_RECHARGE_AMOUNT.parse::<i64>().map_err(|_| {
        OpenRechargeStoreError::Internal("recharge amount ceiling is not an integer".to_owned())
    })?;
    let ceiling_minor = ceiling_major.checked_mul(100).ok_or_else(|| {
        OpenRechargeStoreError::Internal("recharge amount ceiling overflow".to_owned())
    })?;
    let amount = amount_minor.parse::<i64>().map_err(|_| {
        OpenRechargeStoreError::Validation(format!(
            "amount must be a decimal number with at most two fraction digits: {amount_minor}"
        ))
    })?;
    if amount > ceiling_minor {
        return Err(OpenRechargeStoreError::Validation(format!(
            "amount must not exceed {MAX_RECHARGE_AMOUNT}"
        )));
    }
    Ok(())
}

/// Reads the integer micro-credit amount of a Token Bank grant.
fn micro_credits(amount: &CommerceMoney) -> Result<i64, OpenRechargeStoreError> {
    amount
        .as_str()
        .trim()
        .parse::<i64>()
        .map_err(|error| {
            OpenRechargeStoreError::Internal(format!(
                "recharge grant is not an integer micro-credit amount: {error}"
            ))
        })
}

/// Renders integer micro credits as the whole/decimal credit label a recharge
/// sheet shows (for example `100` or `1.5`), never as the raw ledger integer.
fn credits_label(micro: i64) -> String {
    let whole = micro / MICRO_UNITS_PER_CREDIT;
    let fraction = micro % MICRO_UNITS_PER_CREDIT;
    if fraction == 0 {
        return whole.to_string();
    }
    let mut digits = format!("{:06}", fraction.abs());
    while digits.ends_with('0') {
        digits.pop();
    }
    format!("{whole}.{digits}")
}

fn settings_query(
    subject: &OpenRechargeSubject,
) -> Result<RechargeSettingsQuery, OpenRechargeStoreError> {
    RechargeSettingsQuery::new(&subject.tenant_id, subject.organization_id.as_deref())
        .map_err(|error| store_error("recharge settings query rejected", error))
}

/// Collapses commerce status vocabulary into the contract's four states.
fn normalize_status(status: &str) -> String {
    match status.trim().to_ascii_lowercase().as_str() {
        "paid" | "succeeded" | "success" | "completed" => "paid",
        "failed" | "error" => "failed",
        "cancelled" | "canceled" | "closed" | "expired" => "cancelled",
        _ => "pending",
    }
    .to_owned()
}

#[cfg(test)]
mod tests {
    use super::{
        build_order_command, credits_label, major_to_minor, micro_credits, minor_to_major,
        normalize_status, validate_custom_amount_ceiling, OrderCommandParts, CATALOG_UNIT,
        MICRO_UNITS_PER_CREDIT, ORDER_SUBJECT,
    };
    use sdkwork_contract_service::CommerceMoney;
    use sdkwork_order_service::{AccountValueAssetCode, AccountValueOrderSubject};

    fn money(value: &str) -> CommerceMoney {
        CommerceMoney::new(value).expect("test money must be valid")
    }

    fn order_parts<'a>(amount: CommerceMoney, grant: CommerceMoney) -> OrderCommandParts<'a> {
        OrderCommandParts {
            tenant_id: "10001",
            organization_id: Some("20002"),
            owner_user_id: "30003",
            amount,
            currency_code: "cny",
            grant_amount: grant,
            package_id: Some("pkg-100"),
            token: "abc123",
            order_no: "RC0001",
            out_trade_no: "RECHARGE0001",
            requested_at: "2026-11-29 10:00:00",
            expire_at: "2026-11-29 10:30:00",
            idempotency_key: "recharge-1",
        }
    }

    #[test]
    fn amounts_convert_between_major_and_minor_units() {
        assert_eq!(major_to_minor("10").expect("major"), "1000");
        assert_eq!(major_to_minor("10.5").expect("major"), "1050");
        assert_eq!(major_to_minor("0.01").expect("major"), "1");
        assert_eq!(minor_to_major("1000"), "10.00");
        assert_eq!(minor_to_major("1050"), "10.50");
        assert!(major_to_minor("1.234").is_err());
        assert!(major_to_minor("-1").is_err());
    }

    #[test]
    fn statuses_collapse_to_the_contract_vocabulary() {
        assert_eq!(normalize_status("pending_payment"), "pending");
        assert_eq!(normalize_status("SUCCESS"), "paid");
        assert_eq!(normalize_status("canceled"), "cancelled");
        assert_eq!(normalize_status("unknown"), "pending");
    }

    #[test]
    fn a_relay_recharge_order_credits_token_bank() {
        // Regression: the relay recharge used to be created as a
        // `points_recharge` order while `/v1/recharge/balance` (and API-key
        // billing) read the Token Bank wallet, so a paid recharge never reached
        // the Compute Credits account.
        let grant = (100 * MICRO_UNITS_PER_CREDIT).to_string();
        let command = build_order_command(order_parts(money("1000"), money(&grant)))
            .expect("the relay order command must build");

        assert_eq!(command.subject, AccountValueOrderSubject::TokenBankRecharge);
        assert_eq!(command.subject.as_str(), "token_bank_recharge");
        assert_eq!(command.target_asset, AccountValueAssetCode::TokenBank);
        assert_eq!(command.target_asset.as_str(), "token_bank");
        assert_eq!(command.grant_amount.as_str(), grant);
        assert_eq!(command.amount.as_str(), "1000");
        assert_eq!(command.currency_code, "CNY");
        assert_eq!(command.order_no, "RC0001");
        assert_eq!(command.out_trade_no, "RECHARGE0001");
        assert_eq!(command.idempotency_key, "recharge-1");
        assert_eq!(command.expire_at, "2026-11-29 10:30:00");
        assert_eq!(command.package_id.as_deref(), Some("pkg-100"));
        assert!(command.plan_code.is_none());
        assert!(command.plan_period.is_none());
    }

    #[test]
    fn the_relay_catalog_and_orders_agree_on_the_credited_asset() {
        // The unit the catalog advertises and the asset the order credits must
        // be the same wallet the balance endpoint reports.
        assert_eq!(CATALOG_UNIT, "TOKEN_BANK");
        assert_eq!(
            ORDER_SUBJECT.fixed_target_asset(),
            Some(AccountValueAssetCode::TokenBank)
        );
        assert_eq!(
            AccountValueAssetCode::TokenBank.default_unit_code(),
            CATALOG_UNIT
        );
    }

    #[test]
    fn grants_are_read_as_integer_micro_credits() {
        assert_eq!(micro_credits(&money("100000000")).expect("grant"), 100_000_000);
        assert_eq!(micro_credits(&money("0")).expect("zero grant"), 0);
        // A fractional grant is not a valid ledger amount and must fail loudly
        // instead of silently rounding a credit away.
        assert!(micro_credits(&money("1.5")).is_err());
    }

    #[test]
    fn the_package_label_is_whole_or_decimal_credits_not_the_ledger_integer() {
        // Regression: the label used to be `grant_amount.to_string()`, so a
        // 100-credit package advertised "100000000".
        assert_eq!(credits_label(100 * MICRO_UNITS_PER_CREDIT), "100");
        assert_eq!(credits_label(MICRO_UNITS_PER_CREDIT), "1");
        assert_eq!(credits_label(1_500_000), "1.5");
        assert_eq!(credits_label(1), "0.000001");
        assert_eq!(credits_label(0), "0");
    }

    #[test]
    fn custom_amounts_are_capped_at_the_published_ceiling() {
        // 10,000.00 in minor units is the ceiling; one minor unit above is not.
        assert!(validate_custom_amount_ceiling("1000000").is_ok());
        assert!(validate_custom_amount_ceiling("1").is_ok());
        assert!(validate_custom_amount_ceiling("1000001").is_err());
        assert!(validate_custom_amount_ceiling("999999999999").is_err());
        // A value the major-to-minor converter could never produce is invalid
        // input, not a ceiling breach.
        assert!(validate_custom_amount_ceiling("12.34").is_err());
    }
}
