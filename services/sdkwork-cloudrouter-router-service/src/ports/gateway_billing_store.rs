use std::future::Future;
use std::pin::Pin;

use crate::domain::{BillingOwnerKind, DomainError, DomainResult};
use crate::ports::{RechargeSettingsModel, TeamSeatAdmission, TeamSeatAdmissionRequest};
use sdkwork_contract_service::{AdmissionDecision, BillingAdmission, BillingPolicyParams};

pub type GatewayBillingFuture<'a, T> = Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum CustomerChargeMode {
    #[default]
    PrepaidAdjustment,
    Postpaid,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum GatewayBillingSettlementMode {
    #[default]
    Synchronous,
    Asynchronous,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GatewayBillingAmount {
    /// Token Bank smallest-unit amount. The account service only accepts
    /// non-negative integer amounts at this boundary. `currency` remains the
    /// pricing currency for mixed-currency validation; account adapters map
    /// it to the canonical Token Bank asset currency before writing a ledger.
    pub amount: String,
    pub currency: String,
}

/// Identifies the organization Token Bank wallet whose usable Credits gate a
/// team-plan billable request.
///
/// These ids come from the server-resolved billing subject, never from a
/// client-supplied organization header.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TeamServiceCreditQuery {
    pub tenant_id: i64,
    pub organization_id: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GatewayBillingContext {
    pub tenant_id: i64,
    /// 计费归属组织：个人计费时为 key 自身组织（通常 0），团队计费时为
    /// 团队组织 id。钱包定位、定价计划回溯与 usage 归因均使用该维度。
    pub organization_id: i64,
    /// 实际发起请求的用户（个人与团队计费都保留，审计维度）。
    pub user_id: i64,
    /// API key that issued the call, when the caller is a key rather than a
    /// session. Account billing policies can be scoped to one API key (the
    /// most specific scope), so the router must pass this identity to policy
    /// resolution instead of silently resolving only the wider user/organization
    /// scope.
    pub api_key_id: Option<i64>,
    pub request_id: String,
    pub pricing_plan_code: String,
    /// 计费主体类型：决定钱包 owner_type（USER/ORGANIZATION）与
    /// usage 归因列的取值。
    pub billing_owner: BillingOwnerKind,
}

impl GatewayBillingContext {
    /// 团队计费时的钱包属主 id（owner_id = 团队组织 id，与 acct_account
    /// 的组织钱包唯一键约定一致）。
    pub fn wallet_owner_user_id(&self) -> String {
        match self.billing_owner {
            BillingOwnerKind::Organization => self.organization_id.to_string(),
            BillingOwnerKind::Personal => self.user_id.to_string(),
        }
    }

    /// 钱包 owner_type（sdkwork-account acct_account.owner_type）。
    pub fn wallet_owner_type(&self) -> &'static str {
        match self.billing_owner {
            BillingOwnerKind::Organization => "ORGANIZATION",
            BillingOwnerKind::Personal => "USER",
        }
    }
}

pub trait GatewayBillingStore: Send + Sync {
    fn settlement_mode(&self) -> GatewayBillingSettlementMode {
        GatewayBillingSettlementMode::Synchronous
    }

    fn customer_settlement_mode<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, GatewayBillingSettlementMode> {
        let mode = self.settlement_mode();
        Box::pin(async move { Ok(mode) })
    }

    fn customer_charge_mode<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, CustomerChargeMode>;

    fn billing_wallet_id<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, Option<String>> {
        Box::pin(async { Ok(None) })
    }

    /// Resolves the plan-level settlement mode and charge mode together.
    ///
    /// Both live in the same `cloudrouter_pricing_plan` row, so a store that can
    /// read them in one statement must override this: the precharge path of
    /// every billable open-api call otherwise issues two identical lookups that
    /// differ only in the JSON field they project. The default keeps stores that
    /// hold no shared row (in-memory and test doubles) working unchanged.
    fn customer_plan_modes<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, (GatewayBillingSettlementMode, CustomerChargeMode)> {
        Box::pin(async move {
            let settlement_mode = self.customer_settlement_mode(context.clone()).await?;
            let charge_mode = self.customer_charge_mode(context).await?;
            Ok((settlement_mode, charge_mode))
        })
    }

    /// Loads the active cash-to-points exchange settings (Token Bank points
    /// per pricing currency) used to convert a priced charge into the integer
    /// Token Bank units the ledger debits. Tenant-scoped rule first, then the
    /// platform catalog; the parser supplies base-currency defaults when
    /// neither exists. Billing and usage settlement convert charges with
    /// `token_points_for_charge` using these settings so a funded wallet and a
    /// charged fiat amount stay consistent.
    fn load_cash_to_points_settings<'a>(
        &'a self,
        context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, RechargeSettingsModel>;

    /// Reserves funds for a prepaid invocation by creating an account hold.
    /// A hold freezes the amount into `available - reserved` without writing a
    /// ledger entry, so the wallet history never shows a provisional "debit"
    /// that must later be reversed. Returns the hold id (uuid) so the caller
    /// can settle (`settle_hold`) or release (`release_hold`) it exactly once.
    /// The account repository guards the balance with an optimistic version
    /// check, so concurrent precharges can never freeze more than is available.
    fn precharge_hold<'a>(
        &'a self,
        context: GatewayBillingContext,
        amount: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, String>;

    /// Completes a held prepayment: releases the reservation and appends the
    /// single actual-consumption debit. Only `actual` is written to the ledger
    /// (one entry); the difference `reserved - actual` is returned to the
    /// available balance by the release and never appears as a separate
    /// "refund" transaction.
    fn settle_hold<'a>(
        &'a self,
        context: GatewayBillingContext,
        hold_id: String,
        actual: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()>;

    /// Releases an unconsumed hold (e.g. the provider failed before any usage),
    /// returning the frozen amount to the available balance. Writes no ledger
    /// entry, so a failed invocation produces no wallet transaction.
    fn release_hold<'a>(
        &'a self,
        context: GatewayBillingContext,
        hold_id: String,
    ) -> GatewayBillingFuture<'a, ()>;

    /// Legacy prepaid precharge for the asynchronous settlement mode. The
    /// async usage worker reconciles these ledger reservations itself and is
    /// kept byte-compatible with this contract.
    fn precharge<'a>(
        &'a self,
        context: GatewayBillingContext,
        amount: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()>;

    /// Legacy prepaid refund (asynchronous settlement mode only).
    fn refund<'a>(
        &'a self,
        context: GatewayBillingContext,
        reserved: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()>;

    fn charge_postpaid<'a>(
        &'a self,
        context: GatewayBillingContext,
        actual: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, ()>;

    /// Marks usage facts as settled after a synchronous ledger operation has
    /// committed. Implementations must update only pending facts for the
    /// request so replaying an idempotent invocation cannot rewrite history.
    fn mark_usage_settled<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async { Ok(()) })
    }

    /// Records a charge the wallet could not cover **after the prepaid hold was
    /// already captured** (the overage part of `actual > reserved`).
    ///
    /// The request then owns a `consumption` ledger marker, so leaving its usage
    /// facts pending makes the asynchronous settlement worker treat the request
    /// as fully settled and silently drop the remainder. Implementations must
    /// therefore move the pending facts out of the worker's retry set and stamp
    /// the shortfall so operators can collect it (receivable), instead of
    /// pretending the request was paid.
    ///
    /// Postpaid charges are deliberately excluded: they have no capture marker,
    /// so their facts must stay pending and the worker retries them once the
    /// wallet is funded.
    fn mark_usage_uncollected<'a>(
        &'a self,
        _context: GatewayBillingContext,
        _reason: String,
    ) -> GatewayBillingFuture<'a, ()> {
        Box::pin(async { Ok(()) })
    }
    /// Resolves the funding policy that governs the caller.
    ///
    /// The account service owns the policy (`acct_billing_policy`) together with
    /// the rules that apply it. This port carries only the resolved parameters,
    /// so estimation can honour the operator's output ceiling and admission can
    /// ask the account side for a decision; the routing runtime keeps no funding
    /// rules of its own.
    ///
    /// The default is the documented platform policy, which is exactly what an
    /// empty policy table means. Test doubles and deployments without a policy
    /// provider therefore keep their previous behaviour.
    fn billing_policy<'a>(
        &'a self,
        _context: GatewayBillingContext,
    ) -> GatewayBillingFuture<'a, BillingPolicyParams> {
        Box::pin(async { Ok(BillingPolicyParams::default()) })
    }

    /// Returns the account-owned usable, unreserved Token Bank Credits for an
    /// organization wallet.
    ///
    /// This is deliberately independent of `acct_billing_policy`: a team plan
    /// cannot make itself service-available by choosing postpaid or a credit
    /// line. Implementations must read the account-owned Token Bank lot
    /// subledger (live, unexpired, unreserved `remaining_amount`) and current
    /// holds, never a third balance and never a membership entitlement.
    ///
    /// The default fails closed because a store that does not implement this
    /// query cannot prove the organization has usable Credits. Personal traffic
    /// does not call it.
    fn team_service_credit_usable_points<'a>(
        &'a self,
        _query: TeamServiceCreditQuery,
    ) -> GatewayBillingFuture<'a, i64> {
        Box::pin(async {
            Err(DomainError::new(
                "team service credit availability is not configured",
            ))
        })
    }

    /// Re-reads the current commercial membership team seat for the
    /// server-resolved organization/member. Completion settlement uses this
    /// after a deferred create to prove the persisted seat is still active
    /// before pricing or debiting the organization wallet.
    ///
    /// The default fails closed: a store that cannot revalidate the seat cannot
    /// safely settle an organization async task. Personal tasks never call it.
    fn current_team_seat_admission<'a>(
        &'a self,
        _request: TeamSeatAdmissionRequest,
    ) -> GatewayBillingFuture<'a, TeamSeatAdmission> {
        Box::pin(async {
            Err(DomainError::new(
                "current team membership seat revalidation is not configured",
            ))
        })
    }

    /// Decides whether an estimated charge may proceed.
    ///
    /// A store backed by the account service overrides this with the account
    /// admission decision (balance, credit line, envelope, allowance). The
    /// default admits the full estimate as a hold, which is this trait's legacy
    /// behaviour and keeps existing deployments byte-compatible.
    fn authorize_charge<'a>(
        &'a self,
        _context: GatewayBillingContext,
        estimated: GatewayBillingAmount,
    ) -> GatewayBillingFuture<'a, BillingAdmission> {
        let hold_points = estimated.amount.parse::<i64>().unwrap_or(0);
        Box::pin(async move {
            Ok(BillingAdmission {
                decision: AdmissionDecision::Admit { hold_points },
                policy_id: None,
                hold_points,
            })
        })
    }
}
