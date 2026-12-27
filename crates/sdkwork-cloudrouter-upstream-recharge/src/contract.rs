//! Wire contract for the Cloud Router relay recharge Open API.
//!
//! A relay exposes three API-key endpoints, all wrapped in the standard
//! SDKWork envelope (`{ code, data, traceId }`):
//!
//! - `GET  /v1/recharge/balance`
//! - `GET  /v1/recharge/options`
//! - `POST /v1/recharge/orders`
//! - `GET  /v1/recharge/orders/{orderId}`
//!
//! The option catalog mirrors the console recharge sheet: a fixed package list
//! (`grantAmount` + `priceAmount`) plus an optional custom amount, an agreement
//! label, and a single currency for the whole catalog. Orders carry the cashier
//! deep link and QR payload so a caller can render the payment step without
//! another round trip.
//!
//! A Cloud Router relay credits **Token Bank** (Compute Credits) and reports that
//! same wallet through `GET /v1/recharge/balance`; grant amounts travel in the
//! account ledger's micro unit (1 Compute Credit = 1e6 micro), exactly like the
//! order catalog that produces them.
//!
//! This module is shared by the open API (server side) and the administrative
//! recharge client, so the two can never drift.

use serde::{Deserialize, Serialize};

/// Absolute maximum recharge amount accepted by the contract, in major units.
pub const MAX_RECHARGE_AMOUNT: &str = "10000";

/// One fixed recharge package.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RechargeOption {
    /// Relay-owned package id; empty for the custom-amount option.
    pub package_id: String,
    /// Display label supplied by the relay (for example `100 算力额度`).
    pub label: String,
    /// Base grant of the package in the account ledger's micro unit
    /// (1 Compute Credit = 1e6 micro).
    pub points: i64,
    /// Extra points granted on top of `points`.
    pub bonus_points: i64,
    /// Total granted points (`points + bonusPoints`).
    pub grant_amount: i64,
    /// Price in major units, decimal string.
    pub price_amount: String,
    /// ISO-4217 currency code of `priceAmount`.
    pub currency_code: String,
    /// Marks the relay-recommended package.
    pub recommended: bool,
}

/// Balance snapshot of the API key owner on the relay.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RechargeBalance {
    /// Available balance, decimal string in `unit`.
    pub amount: String,
    /// Frozen (held) balance, decimal string in `unit`.
    pub frozen: String,
    /// Asset unit label (for example `TOKEN_BANK` or `POINTS`).
    pub unit: String,
    /// Presentation currency of the balance, if the relay knows it.
    pub currency_code: Option<String>,
    /// Server time the snapshot was produced, RFC 3339.
    pub checked_at: String,
}

/// Full recharge option catalog for one API key owner.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RechargeOptions {
    /// Fixed packages, in relay display order.
    pub items: Vec<RechargeOption>,
    /// Currency shared by `items`.
    pub currency_code: String,
    /// Unit code of the credited asset: `TOKEN_BANK` for Compute Credits, or
    /// `POINTS` on a legacy relay that still sells membership points.
    pub points_unit: String,
    /// Whether the relay accepts an arbitrary amount.
    pub custom_amount_supported: bool,
    /// Lowest accepted custom amount in major units.
    pub min_amount: Option<String>,
    /// Highest accepted custom amount in major units.
    pub max_amount: Option<String>,
    /// Agreement copy the caller must accept before paying.
    pub agreement: String,
}

/// Command that creates a recharge order at the relay.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RechargeOrderRequest {
    /// Fixed package id; mutually exclusive with `amount`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub package_id: Option<String>,
    /// Custom amount in major units; mutually exclusive with `packageId`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub amount: Option<String>,
    /// Relay payment method key; omit to let the relay choose its default.
    ///
    /// A Cloud Router relay creates an order-bound H5 cashier: the payer picks
    /// the channel there, so this value is advisory and never starts a provider
    /// payment on its own.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub payment_method: Option<String>,
    /// Caller-side idempotency key, scoped to the API key owner.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub idempotency_key: Option<String>,
}

impl RechargeOrderRequest {
    /// Validates the mutually exclusive package/amount shape and trims values.
    pub fn normalized(mut self) -> Result<Self, RechargeContractError> {
        self.package_id = trim_option(self.package_id);
        self.amount = trim_option(self.amount);
        self.payment_method = trim_option(self.payment_method);
        self.idempotency_key = trim_option(self.idempotency_key);
        if self.package_id.is_none() && self.amount.is_none() {
            return Err(RechargeContractError::InvalidRequest(
                "one of packageId or amount is required".to_owned(),
            ));
        }
        if self.package_id.is_some() && self.amount.is_some() {
            return Err(RechargeContractError::InvalidRequest(
                "packageId and amount are mutually exclusive".to_owned(),
            ));
        }
        if let Some(amount) = self.amount.as_deref() {
            validate_amount(amount)?;
        }
        Ok(self)
    }
}

fn trim_option(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

/// Rejects non-decimal and non-positive amounts before they reach the relay.
pub fn validate_amount(value: &str) -> Result<(), RechargeContractError> {
    let value = value.trim();
    if value.is_empty() {
        return Err(RechargeContractError::InvalidRequest(
            "amount must not be empty".to_owned(),
        ));
    }
    if value.len() > 32 {
        return Err(RechargeContractError::InvalidRequest(
            "amount is too long".to_owned(),
        ));
    }
    let mut seen_dot = false;
    let mut digits = 0usize;
    for character in value.chars() {
        match character {
            '0'..='9' => digits += 1,
            '.' if !seen_dot => seen_dot = true,
            other => {
                return Err(RechargeContractError::InvalidRequest(format!(
                    "amount must be a decimal number, found {other:?}"
                )))
            }
        }
    }
    if digits == 0 {
        return Err(RechargeContractError::InvalidRequest(
            "amount must contain at least one digit".to_owned(),
        ));
    }
    if value
        .chars()
        .all(|character| character == '0' || character == '.')
    {
        return Err(RechargeContractError::InvalidRequest(
            "amount must be greater than zero".to_owned(),
        ));
    }
    Ok(())
}

/// Recharge order lifecycle snapshot.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RechargeOrder {
    /// Relay order id.
    pub order_id: String,
    /// Relay order number.
    pub order_no: String,
    /// Relay out-trade number used for payment reconciliation.
    pub out_trade_no: String,
    /// Payable amount in major units.
    pub amount: String,
    /// ISO-4217 currency code of `amount`.
    pub currency_code: String,
    /// Credits granted once paid, in the account ledger's micro unit.
    pub points: i64,
    /// Aggregated order status (`pending`, `paid`, `failed`, `cancelled`).
    pub status: String,
    /// Next action the caller should render (`scan_qr`, `cashier`, `redirect`, `none`).
    pub next_action: String,
    /// Cashier deep link, when the relay produced one.
    pub cashier_url: String,
    /// QR payload, when the relay produced one.
    pub qr_code_payload: String,
    /// Payment expiry, RFC 3339.
    pub expires_at: String,
    /// Payment time, RFC 3339; `None` while unpaid.
    pub paid_at: Option<String>,
    /// Creation time, RFC 3339.
    pub created_at: String,
}

/// Contract validation error that never depends on the transport.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum RechargeContractError {
    /// The caller-supplied command is malformed.
    #[error("{0}")]
    InvalidRequest(String),
}

#[cfg(test)]
mod tests {
    use super::{validate_amount, RechargeOption, RechargeOrderRequest};

    #[test]
    fn option_wire_shape_is_camel_case() {
        let option = RechargeOption {
            package_id: "pkg-100".to_owned(),
            label: "100 points".to_owned(),
            points: 100,
            bonus_points: 10,
            grant_amount: 110,
            price_amount: "10.00".to_owned(),
            currency_code: "CNY".to_owned(),
            recommended: true,
        };
        let json = serde_json::to_value(&option).expect("option serializes");
        assert_eq!(json["packageId"], "pkg-100");
        assert_eq!(json["bonusPoints"], 10);
        assert_eq!(json["grantAmount"], 110);
        assert_eq!(json["priceAmount"], "10.00");
    }

    #[test]
    fn amount_validation_rejects_zero_and_non_decimal_values() {
        assert!(validate_amount("0").is_err());
        assert!(validate_amount("0.00").is_err());
        assert!(validate_amount("1.2.3").is_err());
        assert!(validate_amount("10,00").is_err());
        assert!(validate_amount("10").is_ok());
        assert!(validate_amount("10.50").is_ok());
    }

    #[test]
    fn order_request_requires_exactly_one_of_package_or_amount() {
        let neither = RechargeOrderRequest {
            package_id: None,
            amount: None,
            payment_method: None,
            idempotency_key: None,
        };
        assert!(neither.normalized().is_err());

        let both = RechargeOrderRequest {
            package_id: Some("pkg-100".to_owned()),
            amount: Some("10".to_owned()),
            payment_method: None,
            idempotency_key: None,
        };
        assert!(both.normalized().is_err());

        let package = RechargeOrderRequest {
            package_id: Some(" pkg-100 ".to_owned()),
            amount: None,
            payment_method: None,
            idempotency_key: Some(" key ".to_owned()),
        }
        .normalized()
        .expect("package request is valid");
        assert_eq!(package.package_id.as_deref(), Some("pkg-100"));
        assert_eq!(package.idempotency_key.as_deref(), Some("key"));
    }
}

/// Command that redeems a coupon code on the relay for the API key owner.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CouponRedeemRequest {
    /// Coupon redemption code.
    pub coupon_code: String,
    /// Current city code for city-restricted wallet coupons.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub city_code: Option<String>,
    /// Caller-side idempotency key, scoped to the API key owner.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub idempotency_key: Option<String>,
}

impl CouponRedeemRequest {
    /// Trims and validates the coupon code and optional city.
    pub fn normalized(mut self) -> Result<Self, RechargeContractError> {
        self.coupon_code = self.coupon_code.trim().to_owned();
        self.city_code = trim_option(self.city_code);
        self.idempotency_key = trim_option(self.idempotency_key);
        if self.coupon_code.is_empty() {
            return Err(RechargeContractError::InvalidRequest(
                "couponCode is required".to_owned(),
            ));
        }
        if self.coupon_code.len() > 128 {
            return Err(RechargeContractError::InvalidRequest(
                "couponCode must not exceed 128 characters".to_owned(),
            ));
        }
        if self
            .city_code
            .as_deref()
            .is_some_and(|value| value.len() > 64)
        {
            return Err(RechargeContractError::InvalidRequest(
                "cityCode must not exceed 64 characters".to_owned(),
            ));
        }
        if self
            .idempotency_key
            .as_deref()
            .is_some_and(|value| value.len() > 128)
        {
            return Err(RechargeContractError::InvalidRequest(
                "idempotencyKey must not exceed 128 characters".to_owned(),
            ));
        }
        Ok(self)
    }
}

/// Benefit delivered by one coupon redemption.
///
/// The shape mirrors the order app API coupon-redemption benefit projection:
/// `kind` selects which optional fields are populated.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CouponRedeemedBenefit {
    /// Benefit kind: `token_bank_credit`, `points_credit`, `cash_credit` or `subscription`.
    pub kind: String,
    /// Target asset for an account-value benefit (`token_bank`, `subscription`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target_asset: Option<String>,
    /// Token Bank / cash grant in the owning wallet's smallest unit or decimal string.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grant_amount: Option<String>,
    /// Membership points granted.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grant_points: Option<String>,
    /// Currency code of a cash grant or subscription price.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub currency_code: Option<String>,
    /// Subscription product id when a coupon activates a subscription.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub product_id: Option<String>,
    /// Subscription SKU id when a coupon activates a subscription.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sku_id: Option<String>,
    /// Membership package external id when a coupon activates a subscription.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub package_id: Option<String>,
    /// Billing period of the activated subscription.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub period: Option<String>,
    /// Subscription duration in days.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub duration_days: Option<String>,
    /// Daily quota of the activated subscription.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub daily_quota: Option<String>,
    /// Total quota of the activated subscription.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub total_quota: Option<String>,
    /// Membership subscription id created by the coupon.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subscription_id: Option<String>,
    /// Subscription start time (RFC 3339).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub starts_at: Option<String>,
    /// Subscription expiry time (RFC 3339).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub expires_at: Option<String>,
}

/// Result of redeeming one coupon code on the relay.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CouponRedemptionResult {
    /// Relay coupon-redemption order id.
    pub order_id: String,
    /// Relay coupon-redemption order number.
    pub order_no: String,
    /// Fulfillment status (`fulfilled` on success).
    pub status: String,
    /// Whether the idempotency key replayed an existing order.
    pub replayed: bool,
    /// Benefit delivered by the coupon.
    pub benefit: CouponRedeemedBenefit,
}

/// One purchasable personal subscription package on the relay.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubscriptionPlanItem {
    /// Relay package id (membership package external id).
    pub package_id: String,
    /// Catalog package group id.
    pub package_group_id: String,
    /// Stable plan label.
    pub plan_id: String,
    /// Human-readable package name.
    pub name: String,
    /// Optional package description.
    pub description: Option<String>,
    /// Display name of the plan tier.
    pub plan_name: Option<String>,
    /// Plan rank as a decimal string.
    pub plan_rank: String,
    /// Price in major units, decimal string.
    pub price_amount: String,
    /// Struck-through original price in major units, decimal string.
    pub original_price_amount: Option<String>,
    /// ISO-4217 currency code of the price.
    pub currency_code: String,
    /// Billing period duration in days.
    pub duration_days: String,
    /// Membership points included with the package.
    pub points: String,
    /// Gifted platform AI quota points included with the package.
    pub gift_quota_points: String,
    /// Billing recurrence cycle (`month`, `quarter`, `year`, `once`, ...).
    pub recurrence_cycle: Option<String>,
    /// Whether the package is recommended.
    pub recommended: bool,
    /// Free-form tags declared by the catalog.
    pub tags: Vec<String>,
}

/// Purchasable subscription catalog exposed to one API key owner.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubscriptionPlanList {
    /// Fixed subscription packages in relay display order.
    pub items: Vec<SubscriptionPlanItem>,
}

/// Command that creates a subscription purchase order on the relay.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubscriptionOrderRequest {
    /// Relay subscription package id.
    pub package_id: String,
    /// Membership action (`purchase` default, `renew`, `upgrade`, or `add_seats`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub action: Option<String>,
    /// Seat quantity for seat-priced team packages, decimal string.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quantity: Option<String>,
    /// Relay payment method key; omit to let the relay choose its default.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub payment_method: Option<String>,
    /// Relay payment product (`mobile_cashier_h5` default).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub payment_product: Option<String>,
    /// Caller-side idempotency key, scoped to the API key owner.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub idempotency_key: Option<String>,
}

impl SubscriptionOrderRequest {
    /// Trims and validates the subscription purchase command.
    pub fn normalized(mut self) -> Result<Self, RechargeContractError> {
        self.package_id = self.package_id.trim().to_owned();
        self.action = trim_option(self.action).map(|value| value.to_ascii_lowercase());
        self.quantity = trim_option(self.quantity);
        self.payment_method =
            trim_option(self.payment_method).map(|value| value.to_ascii_lowercase());
        self.payment_product =
            trim_option(self.payment_product).map(|value| value.to_ascii_lowercase());
        self.idempotency_key = trim_option(self.idempotency_key);
        if self.package_id.is_empty() {
            return Err(RechargeContractError::InvalidRequest(
                "packageId is required".to_owned(),
            ));
        }
        if self
            .action
            .as_deref()
            .is_some_and(|value| !matches!(value, "purchase" | "renew" | "upgrade" | "add_seats"))
        {
            return Err(RechargeContractError::InvalidRequest(
                "action must be one of: purchase, renew, upgrade, add_seats".to_owned(),
            ));
        }
        if let Some(quantity) = self.quantity.as_deref() {
            let parsed = quantity.parse::<i64>().map_err(|_| {
                RechargeContractError::InvalidRequest(
                    "quantity must be a positive integer".to_owned(),
                )
            })?;
            if !(1..=10_000).contains(&parsed) {
                return Err(RechargeContractError::InvalidRequest(
                    "quantity must be between 1 and 10000".to_owned(),
                ));
            }
        }
        if let Some(method) = self.payment_method.as_deref() {
            if !matches!(method.to_ascii_lowercase().as_str(), "wechat_pay" | "alipay") {
                return Err(RechargeContractError::InvalidRequest(
                    "paymentMethod must be one of: wechat_pay, alipay".to_owned(),
                ));
            }
        }
        if let Some(product) = self.payment_product.as_deref() {
            if !matches!(
                product,
                "mobile_cashier_h5" | "wechat_native" | "alipay_native"
            ) {
                return Err(RechargeContractError::InvalidRequest(
                    "paymentProduct must be one of: mobile_cashier_h5, wechat_native, alipay_native"
                        .to_owned(),
                ));
            }
        }
        if let (Some(method), Some(product)) =
            (self.payment_method.as_deref(), self.payment_product.as_deref())
        {
            let mismatched = matches!(
                (product, method),
                ("wechat_native", "alipay") | ("alipay_native", "wechat_pay")
            );
            if mismatched {
                return Err(RechargeContractError::InvalidRequest(
                    "paymentMethod does not match paymentProduct".to_owned(),
                ));
            }
        }
        if self
            .idempotency_key
            .as_deref()
            .is_some_and(|value| value.len() > 128)
        {
            return Err(RechargeContractError::InvalidRequest(
                "idempotencyKey must not exceed 128 characters".to_owned(),
            ));
        }
        Ok(self)
    }
}

/// Subscription purchase order snapshot.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubscriptionOrder {
    /// Relay order identifier usable for status polling.
    pub order_id: String,
    /// Relay order number.
    pub order_no: String,
    /// Relay out-trade number used for payment reconciliation.
    pub out_trade_no: String,
    /// Membership action (`purchase`, `renew`, `upgrade`, `add_seats`).
    pub action: String,
    /// Purchased package id.
    pub package_id: String,
    /// Purchased package display name.
    pub package_name: String,
    /// Payable amount in major units.
    pub amount: String,
    /// ISO-4217 currency code of `amount`.
    pub currency_code: String,
    /// Billing duration in days.
    pub duration_days: String,
    /// Seat quantity.
    pub quantity: String,
    /// Aggregated order status (`pending`, `paid`, `failed`, `cancelled`).
    pub status: String,
    /// Next action the caller should render (`scan_qr`, `cashier`, `redirect`, `none`).
    pub next_action: String,
    /// Cashier deep link, when the relay produced one.
    pub cashier_url: String,
    /// QR payload, when the relay produced one.
    pub qr_code_payload: String,
    /// Payment expiry, RFC 3339.
    pub expires_at: String,
    /// Payment time, RFC 3339; `None` while unpaid.
    pub paid_at: Option<String>,
    /// Creation time, RFC 3339.
    pub created_at: String,
}

#[cfg(test)]
mod relay_commerce_contract_tests {
    use super::{
        CouponRedeemRequest, CouponRedeemedBenefit, CouponRedemptionResult, SubscriptionOrder,
        SubscriptionOrderRequest, SubscriptionPlanItem, SubscriptionPlanList,
    };

    #[test]
    fn coupon_redemption_wire_shape_and_validation() {
        let request = CouponRedeemRequest {
            coupon_code: " WELCOME ".to_owned(),
            city_code: Some(" 310000 ".to_owned()),
            idempotency_key: Some(" key ".to_owned()),
        }
        .normalized()
        .expect("coupon request is valid");
        assert_eq!(request.coupon_code, "WELCOME");
        assert_eq!(request.city_code.as_deref(), Some("310000"));
        assert_eq!(request.idempotency_key.as_deref(), Some("key"));

        let invalid = CouponRedeemRequest {
            coupon_code: "   ".to_owned(),
            city_code: None,
            idempotency_key: None,
        };
        assert!(invalid.normalized().is_err());

        let outcome = CouponRedemptionResult {
            order_id: "order-coupon-1".to_owned(),
            order_no: "CP0001".to_owned(),
            status: "fulfilled".to_owned(),
            replayed: false,
            benefit: CouponRedeemedBenefit {
                kind: "subscription".to_owned(),
                package_id: Some("101".to_owned()),
                duration_days: Some("30".to_owned()),
                ..CouponRedeemedBenefit::default()
            },
        };
        let json = serde_json::to_value(&outcome).expect("coupon outcome serializes");
        assert_eq!(json["orderId"], "order-coupon-1");
        assert_eq!(json["benefit"]["kind"], "subscription");
        assert_eq!(json["benefit"]["packageId"], "101");
        assert_eq!(json["benefit"]["durationDays"], "30");
        assert!(json["benefit"].get("grantAmount").is_none());
    }

    #[test]
    fn subscription_order_request_validates_action_quantity_and_payment() {
        let request = SubscriptionOrderRequest {
            package_id: " 101 ".to_owned(),
            action: Some("PURCHASE".to_owned()),
            quantity: Some("2".to_owned()),
            payment_method: Some("ALIPAY".to_owned()),
            payment_product: Some("mobile_cashier_h5".to_owned()),
            idempotency_key: Some(" key ".to_owned()),
        }
        .normalized()
        .expect("subscription request is valid");
        assert_eq!(request.package_id, "101");
        assert_eq!(request.action.as_deref(), Some("purchase"));
        assert_eq!(request.payment_method.as_deref(), Some("alipay"));
        assert_eq!(request.idempotency_key.as_deref(), Some("key"));

        for invalid in [
            SubscriptionOrderRequest {
                package_id: " ".to_owned(),
                action: None,
                quantity: None,
                payment_method: None,
                payment_product: None,
                idempotency_key: None,
            },
            SubscriptionOrderRequest {
                package_id: "101".to_owned(),
                action: Some("cancel".to_owned()),
                quantity: None,
                payment_method: None,
                payment_product: None,
                idempotency_key: None,
            },
            SubscriptionOrderRequest {
                package_id: "101".to_owned(),
                action: None,
                quantity: Some("0".to_owned()),
                payment_method: None,
                payment_product: None,
                idempotency_key: None,
            },
            SubscriptionOrderRequest {
                package_id: "101".to_owned(),
                action: None,
                quantity: None,
                payment_method: Some("balance".to_owned()),
                payment_product: None,
                idempotency_key: None,
            },
            SubscriptionOrderRequest {
                package_id: "101".to_owned(),
                action: None,
                quantity: None,
                payment_method: None,
                payment_product: Some("native".to_owned()),
                idempotency_key: None,
            },
        ] {
            assert!(invalid.normalized().is_err());
        }
    }

    #[test]
    fn subscription_plan_and_order_wire_shapes_are_camel_case() {
        let plans = SubscriptionPlanList {
            items: vec![SubscriptionPlanItem {
                package_id: "101".to_owned(),
                package_group_id: "10".to_owned(),
                plan_id: "plan-1".to_owned(),
                name: "Pro Monthly".to_owned(),
                description: None,
                plan_name: Some("Pro".to_owned()),
                plan_rank: "1".to_owned(),
                price_amount: "29.00".to_owned(),
                original_price_amount: None,
                currency_code: "CNY".to_owned(),
                duration_days: "30".to_owned(),
                points: "1000".to_owned(),
                gift_quota_points: "0".to_owned(),
                recurrence_cycle: Some("month".to_owned()),
                recommended: true,
                tags: vec!["pro".to_owned()],
            }],
        };
        let json = serde_json::to_value(&plans).expect("plans serialize");
        assert_eq!(json["items"][0]["packageId"], "101");
        assert_eq!(json["items"][0]["priceAmount"], "29.00");

        let order = SubscriptionOrder {
            order_id: "MB0001".to_owned(),
            order_no: "MB0001".to_owned(),
            out_trade_no: "MEMBERSHIP0001".to_owned(),
            action: "purchase".to_owned(),
            package_id: "101".to_owned(),
            package_name: "Pro Monthly".to_owned(),
            amount: "29.00".to_owned(),
            currency_code: "CNY".to_owned(),
            duration_days: "30".to_owned(),
            quantity: "1".to_owned(),
            status: "pending".to_owned(),
            next_action: "cashier".to_owned(),
            cashier_url: "https://cashier.example/MB0001".to_owned(),
            qr_code_payload: "https://cashier.example/MB0001".to_owned(),
            expires_at: "2026-11-28T01:42:45Z".to_owned(),
            paid_at: None,
            created_at: "2026-11-28T01:12:45Z".to_owned(),
        };
        let json = serde_json::to_value(&order).expect("order serializes");
        assert_eq!(json["orderId"], "MB0001");
        assert_eq!(json["packageName"], "Pro Monthly");
        assert_eq!(json["nextAction"], "cashier");
    }
}
