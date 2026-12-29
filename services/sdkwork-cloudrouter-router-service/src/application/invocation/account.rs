use crate::domain::{ProviderAuthProfile, ProviderRetryPolicy};

/// Waiver reason recorded when the selected upstream account has
/// `billing_enabled = false`. The account serves traffic normally, but the
/// gateway creates no Token Bank hold or debit, no customer charge, and records
/// zero-charge usage facts. Team traffic still requires a membership seat and
/// skips the usable-Credits gate because no Credits can be consumed.
pub const ACCOUNT_BILLING_DISABLED_WAIVER_REASON: &str = "account_billing_disabled";

/// Reconciles the invocation waiver with the currently dispatched upstream
/// account's billing participation. Disabling billing preserves an existing
/// waiver reason (free route or BYOK policy); re-enabling billing clears only
/// the waiver this module installed, so failover between accounts cannot leave
/// a stale non-charging classification behind.
pub(crate) fn apply_account_billing_waiver(invocation: &mut super::Invocation, billing_enabled: bool) {
    if billing_enabled {
        if invocation.charging.waived.as_deref() == Some(ACCOUNT_BILLING_DISABLED_WAIVER_REASON) {
            invocation.charging.waived = None;
        }
    } else if invocation.charging.waived.is_none() {
        invocation.charging.waived = Some(ACCOUNT_BILLING_DISABLED_WAIVER_REASON.to_owned());
    }
}

/// 账号级计费模式，与 `ai_upstream_account.billing_mode` 对齐。
///
/// - `Prepay`：调用前预扣估算金额，成功后按实际用量结算差额，失败释放预扣（默认）。
/// - `Postpay`：调用完成后按真实用量结算。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum AccountBillingMode {
    #[default]
    Prepay,
    Postpay,
}

impl AccountBillingMode {
    pub fn from_code(value: &str) -> Self {
        match value.trim().to_ascii_lowercase().as_str() {
            "postpay" | "post_paid" | "after" => Self::Postpay,
            _ => Self::Prepay,
        }
    }

    pub fn as_code(self) -> &'static str {
        match self {
            Self::Prepay => "prepay",
            Self::Postpay => "postpay",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationAccount {
    pub supplier_code: String,
    pub account_id: i64,
    pub region_code: String,
    pub credential_id: Option<i64>,
    pub credential_rotation: Option<String>,
    pub base_url: Option<String>,
    pub secret_ref: Option<String>,
    pub auth_profile: ProviderAuthProfile,
    pub timeout_ms: Option<u64>,
    pub retry_policy: Option<ProviderRetryPolicy>,
    pub provider_model: Option<String>,
    /// 账号级计费模式：prepay 预扣 / postpay 后扣。路由解析时从
    /// `ai_upstream_account.billing_mode` 读取，缺省 prepay。
    pub billing_mode: AccountBillingMode,
    /// Upstream account group through which the account was routed. Pricing,
    /// settlement, and usage attribution must use this group (not the api
    /// key's auth-time default group) so multi-group keys charge the same
    /// group that selected the account.
    pub account_group_id: Option<i64>,
    pub account_group_code: Option<String>,
    pub pricing_plan_code: Option<String>,
}
