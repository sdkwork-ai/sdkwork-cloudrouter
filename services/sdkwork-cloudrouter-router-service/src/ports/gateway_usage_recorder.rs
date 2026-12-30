use std::future::Future;
use std::pin::Pin;

use crate::infrastructure::decimal_math::{decimal_multiply, decimal_to_scaled, DecimalRounding};
use serde::de::IgnoredAny;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::domain::{BillingMeter, BillingOwnerKind, DecimalValue, DomainError, DomainResult};
use crate::ports::{
    points_per_currency_unit_string, token_points_for_charge, RechargeSettingsModel,
    TeamSeatAdmission,
};

pub type GatewayUsageRecordFuture<'a> = Pin<Box<dyn Future<Output = DomainResult<()>> + Send + 'a>>;

// The PostgreSQL baseline enforces this textual ceiling for NUMERIC(38, 12)
// persistence fields. Check it before DecimalValue parses the input so a
// malformed upstream value cannot force unbounded parser work.
const DECIMAL_INPUT_MAX_BYTES: usize = 40;
pub(crate) const MAX_PRICING_SNAPSHOT_BYTES: i32 = 16 * 1024;

pub trait GatewayUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        _command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async { Ok(()) })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a>;

    fn record_gateway_usage_batch<'a>(
        &'a self,
        commands: Vec<GatewayUsageRecordCommand>,
    ) -> GatewayUsageRecordFuture<'a>
    where
        Self: Sync,
    {
        Box::pin(async move {
            for command in commands {
                self.record_gateway_usage(command).await?;
            }
            Ok(())
        })
    }

    fn record_gateway_trace_with_context<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
        _context: GatewayAccountingRecordContext,
    ) -> GatewayUsageRecordFuture<'a> {
        self.record_gateway_trace(command)
    }

    fn record_gateway_usage_with_context<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
        _context: GatewayAccountingRecordContext,
    ) -> GatewayUsageRecordFuture<'a> {
        self.record_gateway_usage(command)
    }
}

/// Immutable identity captured by the process that handled a gateway request.
///
/// Every field is optional so an old deployment can continue recording traces
/// during the expand phase. Once a non-null snapshot has been stored, SQL
/// upserts preserve it instead of replacing history with a later process
/// identity.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum GatewayUsageAttributionStatus {
    Resolved,
    Unresolved,
    NotApplicable,
    LegacyUnresolved,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum GatewaySeatAttributionStatus {
    Resolved,
    Unresolved,
    NotApplicable,
    LegacyUnresolved,
}

impl GatewayUsageAttributionStatus {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Resolved => "resolved",
            Self::Unresolved => "unresolved",
            Self::NotApplicable => "not_applicable",
            Self::LegacyUnresolved => "legacy_unresolved",
        }
    }
}

impl GatewaySeatAttributionStatus {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Resolved => "resolved",
            Self::Unresolved => "unresolved",
            Self::NotApplicable => "not_applicable",
            Self::LegacyUnresolved => "legacy_unresolved",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayUsageAttribution {
    pub authorization_organization_id: i64,
    pub billing_organization_id: i64,
    pub application_id: Option<String>,
    pub enterprise_order_id: Option<String>,
    pub enterprise_order_no: Option<String>,
    pub seat_id: Option<String>,
    pub seat_name_snapshot: Option<String>,
    pub seat_assigned_at_epoch_millis: Option<i64>,
    pub seat_allocation_method: Option<String>,
    pub seat_policy_id: Option<String>,
    pub user_name_snapshot: Option<String>,
    pub authorization_organization_name_snapshot: Option<String>,
    pub billing_organization_name_snapshot: Option<String>,
    pub status: GatewayUsageAttributionStatus,
    pub seat_status: GatewaySeatAttributionStatus,
    pub reason_code: Option<String>,
    pub resolved_at_epoch_millis: Option<i64>,
    pub commerce_order_id: Option<String>,
    pub commerce_subscription_id: Option<String>,
    pub commerce_payment_id: Option<String>,
    pub billing_wallet_id: Option<String>,
    /// Membership-owned commercial team-seat evidence captured from the
    /// verified membership seat admission. `membership_seat_no` and
    /// `membership_subscription_status` are additive scalars persisted with
    /// the attribution; replay keeps the first captured evidence.
    #[serde(default)]
    pub membership_subscription_id: Option<String>,
    #[serde(default)]
    pub membership_seat_assignment_id: Option<String>,
    #[serde(default)]
    pub membership_seat_no: Option<i64>,
    #[serde(default)]
    pub membership_subscription_status: Option<String>,
    /// Verified IAM organization member id for organization-login / team
    /// traffic. Persisted as the first-class scalar `organization_member_id` on
    /// usage facts and request traces for per-member statistics.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub organization_member_id: Option<String>,
}

impl GatewayUsageAttribution {
    pub fn resolved(
        authorization_organization_id: i64,
        billing_organization_id: i64,
        resolved_at_epoch_millis: i64,
    ) -> Self {
        Self {
            authorization_organization_id,
            billing_organization_id,
            application_id: None,
            enterprise_order_id: None,
            enterprise_order_no: None,
            seat_id: None,
            seat_name_snapshot: None,
            seat_assigned_at_epoch_millis: None,
            seat_allocation_method: None,
            seat_policy_id: None,
            user_name_snapshot: None,
            authorization_organization_name_snapshot: None,
            billing_organization_name_snapshot: None,
            status: GatewayUsageAttributionStatus::Resolved,
            seat_status: GatewaySeatAttributionStatus::NotApplicable,
            reason_code: None,
            resolved_at_epoch_millis: Some(resolved_at_epoch_millis),
            commerce_order_id: None,
            commerce_subscription_id: None,
            commerce_payment_id: None,
            billing_wallet_id: None,
            membership_subscription_id: None,
            membership_seat_assignment_id: None,
            membership_seat_no: None,
            membership_subscription_status: None,
            organization_member_id: None,
        }
    }

    pub fn unresolved(
        authorization_organization_id: i64,
        billing_organization_id: i64,
        reason_code: &str,
    ) -> Self {
        Self {
            authorization_organization_id,
            billing_organization_id,
            application_id: None,
            enterprise_order_id: None,
            enterprise_order_no: None,
            seat_id: None,
            seat_name_snapshot: None,
            seat_assigned_at_epoch_millis: None,
            seat_allocation_method: None,
            seat_policy_id: None,
            user_name_snapshot: None,
            authorization_organization_name_snapshot: None,
            billing_organization_name_snapshot: None,
            status: GatewayUsageAttributionStatus::Unresolved,
            seat_status: GatewaySeatAttributionStatus::Unresolved,
            reason_code: Some(reason_code.to_owned()),
            resolved_at_epoch_millis: None,
            commerce_order_id: None,
            commerce_subscription_id: None,
            commerce_payment_id: None,
            billing_wallet_id: None,
            membership_subscription_id: None,
            membership_seat_assignment_id: None,
            membership_seat_no: None,
            membership_subscription_status: None,
            organization_member_id: None,
        }
    }

    /// Captures verified membership team-seat evidence on an admitted
    /// organization usage attribution. Existing values are never overwritten
    /// so a replay keeps the attribution frozen with its original evidence.
    pub fn apply_membership_team_seat(&mut self, admission: &TeamSeatAdmission) {
        if self.membership_subscription_id.is_none() {
            self.membership_subscription_id = Some(admission.subscription_id.clone());
        }
        if self.membership_seat_assignment_id.is_none() {
            self.membership_seat_assignment_id = Some(admission.seat_assignment_id.clone());
        }
        if self.membership_seat_no.is_none() {
            self.membership_seat_no = Some(admission.seat_no);
        }
        if self.membership_subscription_status.is_none() {
            self.membership_subscription_status = Some(admission.subscription_status.clone());
        }
        if self.organization_member_id.is_none() {
            self.organization_member_id = admission.organization_member_id.clone();
        }
        if self.commerce_subscription_id.is_none() {
            self.commerce_subscription_id = Some(admission.subscription_id.clone());
        }
    }

    pub fn validate(&self) -> DomainResult<()> {
        non_negative_i64(
            "authorization_organization_id",
            self.authorization_organization_id,
        )?;
        non_negative_i64("billing_organization_id", self.billing_organization_id)?;
        for (field, value, max_characters) in [
            ("application_id", self.application_id.as_deref(), 128),
            (
                "enterprise_order_id",
                self.enterprise_order_id.as_deref(),
                64,
            ),
            (
                "enterprise_order_no",
                self.enterprise_order_no.as_deref(),
                64,
            ),
            ("seat_id", self.seat_id.as_deref(), 64),
            ("seat_policy_id", self.seat_policy_id.as_deref(), 64),
            ("commerce_order_id", self.commerce_order_id.as_deref(), 64),
            (
                "commerce_subscription_id",
                self.commerce_subscription_id.as_deref(),
                64,
            ),
            (
                "commerce_payment_id",
                self.commerce_payment_id.as_deref(),
                64,
            ),
            ("billing_wallet_id", self.billing_wallet_id.as_deref(), 64),
            (
                "membership_subscription_id",
                self.membership_subscription_id.as_deref(),
                64,
            ),
            (
                "membership_seat_assignment_id",
                self.membership_seat_assignment_id.as_deref(),
                64,
            ),
            (
                "membership_subscription_status",
                self.membership_subscription_status.as_deref(),
                32,
            ),
            (
                "organization_member_id",
                self.organization_member_id.as_deref(),
                64,
            ),
        ] {
            validate_optional_snapshot_text(field, value, max_characters)?;
        }
        if let Some(value) = self.membership_seat_no {
            positive_i64("membership_seat_no", value)?;
        }
        if self.membership_seat_assignment_id.is_some()
            && self.membership_subscription_id.is_none()
        {
            return Err(DomainError::new(
                "membership seat assignment requires a membership subscription id",
            ));
        }
        if self.membership_seat_no.is_some() && self.membership_seat_assignment_id.is_none() {
            return Err(DomainError::new(
                "membership seat number requires a membership seat assignment id",
            ));
        }
        if self.membership_subscription_status.is_some() && self.membership_subscription_id.is_none()
        {
            return Err(DomainError::new(
                "membership subscription status requires a membership subscription id",
            ));
        }
        for (field, value, max_characters) in [
            (
                "seat_name_snapshot",
                self.seat_name_snapshot.as_deref(),
                128,
            ),
            (
                "user_name_snapshot",
                self.user_name_snapshot.as_deref(),
                200,
            ),
            (
                "authorization_organization_name_snapshot",
                self.authorization_organization_name_snapshot.as_deref(),
                200,
            ),
            (
                "billing_organization_name_snapshot",
                self.billing_organization_name_snapshot.as_deref(),
                200,
            ),
            ("attribution_reason_code", self.reason_code.as_deref(), 96),
        ] {
            validate_optional_text_width(field, value, max_characters)?;
        }
        if let Some(value) = self.seat_assigned_at_epoch_millis {
            non_negative_i64("seat_assigned_at_epoch_millis", value)?;
        }
        if let Some(value) = self.resolved_at_epoch_millis {
            non_negative_i64("attribution_resolved_at_epoch_millis", value)?;
        }
        if self.status == GatewayUsageAttributionStatus::Resolved
            && self.resolved_at_epoch_millis.is_none()
        {
            return Err(DomainError::new(
                "resolved gateway usage attribution requires a resolution timestamp",
            ));
        }
        if self.status == GatewayUsageAttributionStatus::Unresolved
            && self.reason_code.as_deref().is_none_or(str::is_empty)
        {
            return Err(DomainError::new(
                "unresolved gateway usage attribution requires a reason code",
            ));
        }
        if self.seat_status == GatewaySeatAttributionStatus::Resolved {
            if self.status != GatewayUsageAttributionStatus::Resolved {
                return Err(DomainError::new(
                    "resolved gateway seat attribution requires resolved usage attribution",
                ));
            }
            for (field, value) in [
                ("application_id", self.application_id.as_deref()),
                ("enterprise_order_id", self.enterprise_order_id.as_deref()),
                ("seat_id", self.seat_id.as_deref()),
                (
                    "seat_assigned_at_epoch_millis",
                    self.seat_assigned_at_epoch_millis.is_some().then_some("present"),
                ),
                (
                    "seat_allocation_method",
                    self.seat_allocation_method.as_deref(),
                ),
            ] {
                if value.is_none_or(str::is_empty) {
                    return Err(DomainError::new(format!(
                        "resolved gateway seat attribution requires {field}"
                    )));
                }
            }
            match self.seat_allocation_method.as_deref() {
                Some("manual") if self.seat_policy_id.is_some() => {
                    return Err(DomainError::new(
                        "manual gateway seat attribution must not reference a department policy",
                    ));
                }
                Some("department_auto" | "department_login") if self.seat_policy_id.is_none() => {
                    return Err(DomainError::new(
                        "department gateway seat attribution requires a policy reference",
                    ));
                }
                Some("manual" | "department_auto" | "department_login") => {}
                _ => {
                    return Err(DomainError::new(
                        "gateway seat allocation method is invalid",
                    ));
                }
            }
        } else if self.seat_id.is_some() {
            return Err(DomainError::new(
                "unresolved or not-applicable gateway seat attribution must not contain a seat id",
            ));
        }
        if self.seat_status == GatewaySeatAttributionStatus::Unresolved
            && self.reason_code.as_deref().is_none_or(str::is_empty)
        {
            return Err(DomainError::new(
                "unresolved gateway seat attribution requires a reason code",
            ));
        }
        Ok(())
    }
}

impl Default for GatewayUsageAttribution {
    fn default() -> Self {
        Self {
            authorization_organization_id: 0,
            billing_organization_id: 0,
            application_id: None,
            enterprise_order_id: None,
            enterprise_order_no: None,
            seat_id: None,
            seat_name_snapshot: None,
            seat_assigned_at_epoch_millis: None,
            seat_allocation_method: None,
            seat_policy_id: None,
            user_name_snapshot: None,
            authorization_organization_name_snapshot: None,
            billing_organization_name_snapshot: None,
            status: GatewayUsageAttributionStatus::LegacyUnresolved,
            seat_status: GatewaySeatAttributionStatus::LegacyUnresolved,
            reason_code: None,
            resolved_at_epoch_millis: None,
            commerce_order_id: None,
            commerce_subscription_id: None,
            commerce_payment_id: None,
            billing_wallet_id: None,
            membership_subscription_id: None,
            membership_seat_assignment_id: None,
            membership_seat_no: None,
            membership_subscription_status: None,
            organization_member_id: None,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayTraceAttribution {
    pub gateway_instance_id: Option<i64>,
    pub gateway_instance_code_snapshot: Option<String>,
    pub gateway_region_code_snapshot: Option<String>,
    pub gateway_node_name_snapshot: Option<String>,
}

/// Immutable persistence context captured by the gateway that handled the
/// provider request. Durable retries must replay this context instead of using
/// the retry worker's clock or node identity.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayAccountingRecordContext {
    pub attribution: GatewayTraceAttribution,
    pub started_at_epoch_millis: i64,
    pub ended_at_epoch_millis: i64,
    pub user_agent_hash: Option<String>,
}

impl GatewayAccountingRecordContext {
    pub fn from_trace(
        command: &GatewayRequestTraceCommand,
        attribution: GatewayTraceAttribution,
        ended_at_epoch_millis: i64,
    ) -> DomainResult<Self> {
        let latency_millis = command.latency_ms.unwrap_or_default().max(0);
        let context = Self {
            attribution,
            started_at_epoch_millis: ended_at_epoch_millis.saturating_sub(latency_millis),
            ended_at_epoch_millis,
            user_agent_hash: hash_optional_text(command.user_agent.as_deref()),
        };
        context.validate()?;
        Ok(context)
    }

    pub fn from_usage(
        command: &GatewayUsageRecordCommand,
        attribution: GatewayTraceAttribution,
        ended_at_epoch_millis: i64,
    ) -> DomainResult<Self> {
        Self::from_trace(&command.trace_command(), attribution, ended_at_epoch_millis)
    }

    pub fn validate(&self) -> DomainResult<()> {
        self.attribution.validate()?;
        if self.started_at_epoch_millis < 0 || self.ended_at_epoch_millis < 0 {
            return Err(DomainError::new(
                "gateway accounting timestamps must be non-negative",
            ));
        }
        if self.ended_at_epoch_millis < self.started_at_epoch_millis {
            return Err(DomainError::new(
                "gateway accounting ended_at must not precede started_at",
            ));
        }
        if self.user_agent_hash.as_ref().is_some_and(|value| {
            value.len() != 64 || !value.bytes().all(|byte| byte.is_ascii_hexdigit())
        }) {
            return Err(DomainError::new(
                "gateway accounting user_agent_hash must be a SHA-256 hex digest",
            ));
        }
        Ok(())
    }
}

impl GatewayTraceAttribution {
    pub fn validate(&self) -> DomainResult<()> {
        if let Some(gateway_instance_id) = self.gateway_instance_id {
            positive_i64("gateway_instance_id", gateway_instance_id)?;
        }
        validate_optional_snapshot_text(
            "gateway_instance_code_snapshot",
            self.gateway_instance_code_snapshot.as_deref(),
            128,
        )?;
        validate_optional_snapshot_text(
            "gateway_region_code_snapshot",
            self.gateway_region_code_snapshot.as_deref(),
            64,
        )?;
        validate_optional_snapshot_text(
            "gateway_node_name_snapshot",
            self.gateway_node_name_snapshot.as_deref(),
            128,
        )
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayRequestTraceCommand {
    pub request_id: String,
    pub trace_id: Option<String>,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
    #[serde(default)]
    pub usage_attribution: GatewayUsageAttribution,
    /// 计费主体类型（usage 归因 owner_type 列：1=用户，2=组织）。
    pub billing_owner: BillingOwnerKind,
    /// 团队名称快照（组织主体时写入 owner_name_snapshot 列）。
    #[serde(default)]
    pub billing_owner_name: Option<String>,
    pub api_key_id: i64,
    pub api_key_name_snapshot: String,
    pub account_group_id: i64,
    pub upstream_account_group_snapshot: String,
    pub catalog_key: String,
    pub requested_model: String,
    pub requested_model_catalog_key: String,
    pub supplier_code: String,
    pub account_id: i64,
    pub provider_model: String,
    pub provider_native_model: String,
    pub region_code: String,
    pub request_path: String,
    pub http_method: String,
    pub user_agent: Option<String>,
    pub client_ip: Option<String>,
    pub http_status: Option<u16>,
    pub streaming: bool,
    pub prompt_tokens: i64,
    pub completion_tokens: i64,
    pub cached_tokens: i64,
    pub total_tokens: i64,
    pub latency_ms: Option<i64>,
    pub ttft_ms: Option<i64>,
    pub provider_error_code: Option<String>,
    pub error_type: Option<String>,
    pub error_message_masked: Option<String>,
}

impl GatewayRequestTraceCommand {
    pub fn validate(&self) -> DomainResult<()> {
        positive_i64("tenant_id", self.tenant_id)?;
        non_negative_i64("organization_id", self.organization_id)?;
        self.usage_attribution.validate()?;
        required_text("request_id", &self.request_id, 128)?;
        for (field, value, max_characters) in [
            (
                "api_key_name_snapshot",
                self.api_key_name_snapshot.as_str(),
                128,
            ),
            (
                "upstream_account_group_snapshot",
                self.upstream_account_group_snapshot.as_str(),
                128,
            ),
            ("supplier_code", self.supplier_code.as_str(), 128),
            ("requested_model", self.requested_model.as_str(), 256),
            (
                "requested_model_catalog_key",
                self.requested_model_catalog_key.as_str(),
                256,
            ),
            ("provider_model", self.provider_model.as_str(), 256),
            (
                "provider_native_model",
                self.provider_native_model.as_str(),
                256,
            ),
            ("region_code", self.region_code.as_str(), 64),
            ("request_path", self.request_path.as_str(), 256),
            ("http_method", self.http_method.as_str(), 16),
        ] {
            validate_text_width(field, value, max_characters)?;
        }
        for (field, value, max_characters) in [
            ("trace_id", self.trace_id.as_deref(), 128),
            (
                "provider_error_code",
                self.provider_error_code.as_deref(),
                128,
            ),
            ("error_type", self.error_type.as_deref(), 128),
            (
                "error_message_masked",
                self.error_message_masked.as_deref(),
                1024,
            ),
        ] {
            validate_optional_text_width(field, value, max_characters)?;
        }
        validate_http_status(self.http_status)?;
        for (field, value) in [
            ("prompt_tokens", self.prompt_tokens),
            ("completion_tokens", self.completion_tokens),
            ("cached_tokens", self.cached_tokens),
            ("total_tokens", self.total_tokens),
        ] {
            non_negative_i64(field, value)?;
        }
        validate_optional_non_negative_i32("latency_ms", self.latency_ms)?;
        validate_optional_non_negative_i32("ttft_ms", self.ttft_ms)?;
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayUsageRecordCommand {
    pub request_id: String,
    pub trace_id: Option<String>,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
    #[serde(default)]
    pub usage_attribution: GatewayUsageAttribution,
    /// 计费主体类型（usage 归因 owner_type 列：1=用户，2=组织）。
    pub billing_owner: BillingOwnerKind,
    /// 团队名称快照（组织主体时写入 owner_name_snapshot 列）。
    #[serde(default)]
    pub billing_owner_name: Option<String>,
    pub api_key_id: i64,
    pub api_key_name_snapshot: String,
    pub account_group_id: i64,
    pub upstream_account_group_snapshot: String,
    pub catalog_key: String,
    pub requested_model: String,
    pub requested_model_catalog_key: String,
    pub supplier_code: String,
    pub account_id: i64,
    pub provider_model: String,
    pub provider_native_model: String,
    pub region_code: String,
    pub request_path: String,
    pub http_method: String,
    pub user_agent: Option<String>,
    pub client_ip: Option<String>,
    pub http_status: u16,
    pub streaming: bool,
    pub modality: i64,
    pub usage_type: i64,
    pub billing_meter_code: String,
    pub unit_size: String,
    pub billable_quantity: String,
    pub rated_quantity: String,
    pub prompt_tokens: i64,
    pub completion_tokens: i64,
    pub cached_tokens: i64,
    pub total_tokens: i64,
    pub request_count: i64,
    pub result_count: i64,
    pub item_count: i64,
    pub character_count: i64,
    pub image_count: i64,
    pub audio_seconds: Option<String>,
    pub video_seconds: Option<String>,
    pub latency_ms: Option<i64>,
    pub ttft_ms: Option<i64>,
    pub provider_error_code: Option<String>,
    pub error_type: Option<String>,
    pub error_message_masked: Option<String>,
    pub decision_status: String,
    pub billability: String,
    pub reason_code: String,
    pub strategy_code: Option<String>,
    pub base_input_unit_price: String,
    pub base_output_unit_price: String,
    pub cache_read_unit_price: String,
    pub rate_multiplier: String,
    pub reference_multiplier: String,
    pub official_reference_amount: String,
    pub customer_charge_amount: String,
    pub upstream_cost_amount: String,
    pub currency: String,
    /// Settlement-derived token points actually debited from the account Token
    /// Bank wallet for this usage fact. Populated by the pricing settlement
    /// interceptor using the Token Bank rounding rule (ceil(amount × 10), with
    /// cumulative allocation across the request's chargeable facts). A `None`
    /// means the fact was recorded outside the settlement allocation path; the
    /// recorder then falls back to the per-fact ceiled value for display.
    #[serde(default)]
    pub debit_points: Option<i64>,
    pub pricing_plan_code: String,
    pub billing_components: String,
    pub pricing_snapshot: String,
    /// Which pricing layer decided the customer amount.
    /// Empty for a decision that never reached a priced rate.
    #[serde(default)]
    pub pricing_layer: String,
    #[serde(default)]
    pub official_rate: Option<GatewayOfficialRateReference>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayOfficialRateReference {
    #[serde(default)]
    pub record_identity: Option<GatewayRatingRecordIdentity>,
    pub price_book_code: String,
    pub rate_hash: String,
    pub product_code: String,
    pub operation_code: String,
    pub billability: String,
    pub charge_timing: String,
    pub calculation_mode: String,
    pub quantity_aggregation: String,
    pub unit_size: String,
    pub unit_price: String,
    pub plan_unit_price: String,
    pub rated_reference_unit_price: String,
    pub rated_unit_price: String,
    pub rated_procurement_unit_price: Option<String>,
    pub minimum_quantity: String,
    pub quantity_step: Option<String>,
    pub conditions: Vec<GatewayPricingRateCondition>,
    pub tiers: Vec<GatewayPricingRateTier>,
    pub formula: Option<GatewayPricingFormula>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayRatingRecordIdentity {
    pub price_book_tenant_id: i64,
    pub price_book_organization_id: i64,
    pub price_book_id: i64,
    pub rate_id: i64,
    pub account_rate_card_tenant_id: i64,
    pub account_rate_card_organization_id: i64,
    pub account_rate_card_id: i64,
    pub pricing_plan_tenant_id: i64,
    pub pricing_plan_organization_id: i64,
    pub pricing_plan_id: i64,
    pub pricing_rule_tenant_id: i64,
    pub pricing_rule_organization_id: i64,
    pub pricing_rule_id: i64,
}

impl GatewayRatingRecordIdentity {
    fn validate(&self) -> DomainResult<()> {
        for (field, value) in [
            ("price_book_tenant_id", self.price_book_tenant_id),
            (
                "price_book_organization_id",
                self.price_book_organization_id,
            ),
            (
                "account_rate_card_tenant_id",
                self.account_rate_card_tenant_id,
            ),
            (
                "account_rate_card_organization_id",
                self.account_rate_card_organization_id,
            ),
            ("pricing_plan_tenant_id", self.pricing_plan_tenant_id),
            (
                "pricing_plan_organization_id",
                self.pricing_plan_organization_id,
            ),
            ("pricing_rule_tenant_id", self.pricing_rule_tenant_id),
            (
                "pricing_rule_organization_id",
                self.pricing_rule_organization_id,
            ),
        ] {
            non_negative_i64(field, value)?;
        }
        for (field, value) in [
            ("price_book_id", self.price_book_id),
            ("rate_id", self.rate_id),
            ("account_rate_card_id", self.account_rate_card_id),
            ("pricing_plan_id", self.pricing_plan_id),
            ("pricing_rule_id", self.pricing_rule_id),
        ] {
            positive_i64(field, value)?;
        }
        if self.pricing_rule_tenant_id != self.pricing_plan_tenant_id
            || self.pricing_rule_organization_id != self.pricing_plan_organization_id
        {
            return Err(DomainError::new(
                "pricing rule identity must share the pricing plan scope",
            ));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayPricingRateCondition {
    pub dimension_code: String,
    pub operator_code: String,
    pub value: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayPricingRateTier {
    pub tier_code: String,
    pub lower_bound: String,
    pub upper_bound: Option<String>,
    pub unit_size: String,
    pub unit_price: String,
    pub flat_amount: String,
    pub currency_code: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayPricingFormula {
    pub formula_code: String,
    pub formula_version: String,
    pub constant_units: String,
    pub quantity_coefficient: String,
    pub minimum_units: Option<String>,
    pub maximum_units: Option<String>,
    pub terms: Vec<GatewayPricingFormulaTerm>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayPricingFormulaTerm {
    pub term_code: String,
    pub dimension_code: String,
    pub coefficient: String,
}

impl GatewayOfficialRateReference {
    pub fn validate(&self) -> DomainResult<()> {
        for (field, value, max_characters) in [
            ("price_book_code", self.price_book_code.as_str(), 160),
            ("rate_hash", self.rate_hash.as_str(), 128),
            ("product_code", self.product_code.as_str(), 160),
            ("operation_code", self.operation_code.as_str(), 160),
            ("billability", self.billability.as_str(), 32),
            ("charge_timing", self.charge_timing.as_str(), 32),
            ("calculation_mode", self.calculation_mode.as_str(), 32),
            (
                "quantity_aggregation",
                self.quantity_aggregation.as_str(),
                32,
            ),
        ] {
            required_text(field, value, max_characters)?;
        }
        if !matches!(
            self.billability.as_str(),
            "chargeable" | "free" | "not_applicable" | "unknown"
        ) {
            return Err(DomainError::new(
                "gateway usage official rate billability is unsupported",
            ));
        }
        if !matches!(
            self.calculation_mode.as_str(),
            "per_unit" | "flat" | "graduated" | "volume" | "formula"
        ) {
            return Err(DomainError::new(
                "gateway usage official rate calculation mode is unsupported",
            ));
        }
        let unit_size = positive_decimal_value("official_rate.unit_size", &self.unit_size)?;
        if self.calculation_mode == "flat" && unit_size != DecimalValue::ONE {
            return Err(DomainError::new(
                "flat gateway usage official rate unit_size must equal one",
            ));
        }
        non_negative_decimal("official_rate.unit_price", &self.unit_price)?;
        non_negative_decimal("official_rate.plan_unit_price", &self.plan_unit_price)?;
        non_negative_decimal(
            "official_rate.rated_reference_unit_price",
            &self.rated_reference_unit_price,
        )?;
        non_negative_decimal("official_rate.rated_unit_price", &self.rated_unit_price)?;
        validate_optional_non_negative_decimal(
            "official_rate.rated_procurement_unit_price",
            self.rated_procurement_unit_price.as_deref(),
        )?;
        non_negative_decimal("official_rate.minimum_quantity", &self.minimum_quantity)?;
        validate_optional_non_negative_decimal(
            "official_rate.quantity_step",
            self.quantity_step.as_deref(),
        )?;
        if self
            .quantity_step
            .as_deref()
            .is_some_and(|value| DecimalValue::parse(value).is_ok_and(|value| value.is_zero()))
        {
            return Err(DomainError::new(
                "official_rate.quantity_step must be positive",
            ));
        }
        for condition in &self.conditions {
            required_text(
                "official_rate.condition.dimension_code",
                &condition.dimension_code,
                96,
            )?;
            required_text(
                "official_rate.condition.operator_code",
                &condition.operator_code,
                16,
            )?;
        }
        for tier in &self.tiers {
            required_text("official_rate.tier.tier_code", &tier.tier_code, 96)?;
            non_negative_decimal("official_rate.tier.lower_bound", &tier.lower_bound)?;
            validate_optional_non_negative_decimal(
                "official_rate.tier.upper_bound",
                tier.upper_bound.as_deref(),
            )?;
            positive_decimal_value("official_rate.tier.unit_size", &tier.unit_size)?;
            non_negative_decimal("official_rate.tier.unit_price", &tier.unit_price)?;
            non_negative_decimal("official_rate.tier.flat_amount", &tier.flat_amount)?;
            required_text("official_rate.tier.currency_code", &tier.currency_code, 10)?;
        }
        if let Some(formula) = self.formula.as_ref() {
            required_text(
                "official_rate.formula.formula_code",
                &formula.formula_code,
                96,
            )?;
            required_text(
                "official_rate.formula.formula_version",
                &formula.formula_version,
                64,
            )?;
            non_negative_decimal(
                "official_rate.formula.constant_units",
                &formula.constant_units,
            )?;
            non_negative_decimal(
                "official_rate.formula.quantity_coefficient",
                &formula.quantity_coefficient,
            )?;
            validate_optional_non_negative_decimal(
                "official_rate.formula.minimum_units",
                formula.minimum_units.as_deref(),
            )?;
            validate_optional_non_negative_decimal(
                "official_rate.formula.maximum_units",
                formula.maximum_units.as_deref(),
            )?;
            for term in &formula.terms {
                required_text("official_rate.formula.term_code", &term.term_code, 96)?;
                required_text(
                    "official_rate.formula.dimension_code",
                    &term.dimension_code,
                    96,
                )?;
                non_negative_decimal("official_rate.formula.coefficient", &term.coefficient)?;
            }
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GatewayUsageQuantity {
    pub billable_quantity: String,
    pub request_count: i64,
    pub result_count: i64,
    pub item_count: i64,
    pub character_count: i64,
    pub image_count: i64,
    pub audio_seconds: Option<String>,
    pub video_seconds: Option<String>,
}

impl GatewayUsageQuantity {
    pub fn for_meter(meter: BillingMeter, quantity: impl AsRef<str>) -> DomainResult<Self> {
        let quantity = quantity.as_ref();
        match meter {
            BillingMeter::LlmInputToken
            | BillingMeter::LlmOutputToken
            | BillingMeter::LlmReasoningToken
            | BillingMeter::LlmCacheWriteToken
            | BillingMeter::LlmCacheReadToken
            | BillingMeter::EmbeddingInputToken
            | BillingMeter::AudioInputToken
            | BillingMeter::AudioOutputToken
            | BillingMeter::ImageInputToken
            | BillingMeter::ImageOutputToken
            | BillingMeter::VideoInputToken
            | BillingMeter::VideoOutputToken => Self::tokens(integer_quantity("tokens", quantity)?),
            BillingMeter::ApiRequest
            | BillingMeter::ToolCall
            | BillingMeter::WebSearchCall
            | BillingMeter::FileSearchCall
            | BillingMeter::CodeInterpreterSession
            | BillingMeter::ContainerSession => {
                Self::requests(positive_integer_quantity("request_count", quantity)?)
            }
            BillingMeter::ImageResult | BillingMeter::EmbeddingImage => {
                Self::images(positive_integer_quantity("image_count", quantity)?)
            }
            BillingMeter::ApiResult | BillingMeter::VideoResult | BillingMeter::SfxResult => {
                Self::results(positive_integer_quantity("result_count", quantity)?)
            }
            BillingMeter::ApiItem
            | BillingMeter::RerankSearch
            | BillingMeter::RerankDocument
            | BillingMeter::DocumentPage => {
                Self::items(positive_integer_quantity("item_count", quantity)?)
            }
            BillingMeter::TtsInputCharacter | BillingMeter::SpeechCharacter => {
                Self::characters(positive_integer_quantity("character_count", quantity)?)
            }
            BillingMeter::AudioInputSecond
            | BillingMeter::AudioOutputSecond
            | BillingMeter::MusicOutputSecond => Self::audio_seconds(quantity),
            BillingMeter::AudioInputMinute
            | BillingMeter::AudioOutputMinute
            | BillingMeter::SttAudioMinute => Self::audio_minutes(quantity),
            BillingMeter::VideoInputSecond | BillingMeter::VideoOutputSecond => {
                Self::video_seconds(quantity)
            }
            BillingMeter::Unknown
            | BillingMeter::LlmCacheStorageTokenHour
            | BillingMeter::ImagePixel
            | BillingMeter::ImageMegapixel
            | BillingMeter::StorageGbDay
            | BillingMeter::BandwidthGb => {
                let quantity = positive_decimal("billable_quantity", quantity)?;
                Ok(Self {
                    billable_quantity: quantity,
                    ..Self::zero()
                })
            }
        }
    }

    pub fn tokens(tokens: i64) -> DomainResult<Self> {
        non_negative_i64("tokens", tokens)?;
        Ok(Self {
            billable_quantity: tokens.to_string(),
            request_count: 1,
            ..Self::zero()
        })
    }

    pub fn single_request() -> Self {
        Self {
            billable_quantity: "1".to_owned(),
            request_count: 1,
            ..Self::zero()
        }
    }

    pub fn requests(count: i64) -> DomainResult<Self> {
        positive_i64("request_count", count)?;
        Ok(Self {
            billable_quantity: count.to_string(),
            request_count: count,
            ..Self::zero()
        })
    }

    pub fn results(count: i64) -> DomainResult<Self> {
        positive_i64("result_count", count)?;
        Ok(Self {
            billable_quantity: count.to_string(),
            result_count: count,
            ..Self::zero()
        })
    }

    pub fn items(count: i64) -> DomainResult<Self> {
        positive_i64("item_count", count)?;
        Ok(Self {
            billable_quantity: count.to_string(),
            item_count: count,
            ..Self::zero()
        })
    }

    pub fn characters(count: i64) -> DomainResult<Self> {
        positive_i64("character_count", count)?;
        Ok(Self {
            billable_quantity: count.to_string(),
            character_count: count,
            ..Self::zero()
        })
    }

    pub fn images(count: i64) -> DomainResult<Self> {
        positive_i64("image_count", count)?;
        Ok(Self {
            billable_quantity: count.to_string(),
            image_count: count,
            ..Self::zero()
        })
    }

    pub fn audio_seconds(seconds: impl AsRef<str>) -> DomainResult<Self> {
        let seconds = positive_decimal("audio_seconds", seconds.as_ref())?;
        Ok(Self {
            billable_quantity: seconds.clone(),
            audio_seconds: Some(seconds),
            ..Self::zero()
        })
    }

    pub fn audio_minutes(minutes: impl AsRef<str>) -> DomainResult<Self> {
        let minutes = positive_decimal_value("audio_minutes", minutes.as_ref())?;
        let seconds = minutes.multiply_i64(60)?;
        Ok(Self {
            billable_quantity: minutes.to_fixed_string(12),
            audio_seconds: Some(seconds.to_fixed_string(12)),
            ..Self::zero()
        })
    }

    pub fn video_seconds(seconds: impl AsRef<str>) -> DomainResult<Self> {
        let seconds = positive_decimal("video_seconds", seconds.as_ref())?;
        Ok(Self {
            billable_quantity: seconds.clone(),
            video_seconds: Some(seconds),
            ..Self::zero()
        })
    }

    fn zero() -> Self {
        Self {
            billable_quantity: "0".to_owned(),
            request_count: 0,
            result_count: 0,
            item_count: 0,
            character_count: 0,
            image_count: 0,
            audio_seconds: None,
            video_seconds: None,
        }
    }
}

/// Token Bank smallest-unit micro-points for a single currency amount under the
/// **configured** exchange settings (`amount × currency→CNY × base points per
/// CNY`, ceiled at the micro scale). This is the same conversion the wallet
/// debit uses, so the recorded `debit_points` of a usage fact never drifts from
/// what was actually taken from the Token Bank. Unlike the strict settlement
/// path it never fails: when the currency has no explicit rate the subject's
/// base-currency conversion is used, so the admin usage record still shows the
/// points a positive cash amount is worth instead of a blank cell.
pub fn configured_token_points_for_charge(
    customer_charge_amount: &str,
    currency_code: &str,
    settings: &RechargeSettingsModel,
) -> Option<i64> {
    if DecimalValue::parse(customer_charge_amount).is_ok_and(|value| value <= DecimalValue::ZERO) {
        return Some(0);
    }
    let factor = points_per_currency_unit_string(currency_code, settings).ok()?;
    let product = decimal_multiply(
        customer_charge_amount,
        &factor,
        6,
        DecimalRounding::Ceil,
    )
    .ok()?;
    let micro = decimal_to_scaled(&product, 6, DecimalRounding::Floor).ok()?;
    i64::try_from(micro).ok()
}

/// Token Bank smallest-unit micro-points for a single currency amount, using
/// the same rounding rule as the billing store and settlement worker: the
/// ceiling of `amount × 10 × 1e6` micro (one whole point == 1e6 micro, and one
/// point equals 0.1 pricing-currency units under the default rate).
pub fn token_points_for_charge_amount(customer_charge_amount: &str) -> Option<i64> {
    token_points_for_decimal(DecimalValue::parse(customer_charge_amount).ok()?)
}

/// Converts a currency amount to Token Bank **micro**-points with a ceiling at
/// the micro scale so fractional charges never short the merchant. Legacy
/// helper kept for callers that lack the configured exchange settings; the
/// production chain prefers `token_points_for_charge` with the recharge
/// settings. Uses the shared exact arithmetic (default rate 10 points per
/// major unit) so `micro = ceil(amount × 1e7)` loses nothing to floats.
pub fn token_points_for_decimal(value: DecimalValue) -> Option<i64> {
    if value <= DecimalValue::ZERO {
        return Some(0);
    }
    // amount × 10 points × 1e6 micro/point = amount × 1e7 micro, ceiled at the
    // micro scale by the shared multiplier (scale 6, ceil) and read back exact.
    let fixed = value.to_fixed_string(12);
    let product = decimal_multiply(&fixed, "10", 6, DecimalRounding::Ceil).ok()?;
    let micro = decimal_to_scaled(&product, 6, DecimalRounding::Floor).ok()?;
    i64::try_from(micro).ok()
}

/// Distributes a request's total Token Bank debit across its chargeable usage
/// facts using cumulative ceiling, so the individual `debit_points` values sum
/// to the same total the billing store debits from the wallet. This mirrors
/// the async settlement worker's per-candidate token allocation. The charge →
/// Token Bank conversion uses the configured cash→Token-Bank exchange settings
/// (currency→CNY × base points per CNY) so a funded wallet and a charged fiat
/// amount stay consistent for every currency. Non-chargeable facts are recorded
/// with zero points.
///
/// `waived` means the request produced no customer charge at all (the provider
/// answered 2xx with nothing the vendor bills for, or the account admission
/// waived it). The wallet returns the reservation untouched, so every fact of
/// that request must carry zero points; charging the priced amount here would
/// publish a Token Bank debit that never happened.
pub fn allocate_request_debit_points(
    commands: &mut [GatewayUsageRecordCommand],
    settings: &RechargeSettingsModel,
) -> DomainResult<()> {
    allocate_request_debit_points_for_charge(commands, settings, false)
}

/// [`allocate_request_debit_points`] with the request-level waived flag made
/// explicit, so the settlement interceptor and its tests share one rule.
pub fn allocate_request_debit_points_for_charge(
    commands: &mut [GatewayUsageRecordCommand],
    settings: &RechargeSettingsModel,
    waived: bool,
) -> DomainResult<()> {
    let Some(currency) = commands
        .iter()
        .find(|command| command.decision_status == "rated" && command.billability == "chargeable")
        .map(|command| command.currency.clone())
    else {
        return Ok(());
    };
    let mut cumulative = DecimalValue::ZERO;
    let mut allocated = 0_i64;
    for command in commands.iter_mut() {
        if waived || command.decision_status != "rated" || command.billability != "chargeable" {
            command.debit_points = Some(0);
            continue;
        }
        if command.currency != currency {
            return Err(DomainError::new(format!(
                "request usage facts mix charge currencies {} and {}",
                currency, command.currency
            )));
        }
        let amount = DecimalValue::parse(&command.customer_charge_amount).map_err(|error| {
            DomainError::new(format!(
                "usage charge amount cannot be converted to Token Bank points: {error}"
            ))
        })?;
        let sum = cumulative.checked_add(amount).map_err(|error| {
            DomainError::new(format!(
                "usage charge amount overflow while allocating Token Bank points: {error}"
            ))
        })?;
        let cumulative_points =
            token_points_for_charge(&sum.to_fixed_string(12), &currency, settings).map_err(
                |error| {
                    DomainError::new(format!(
                        "usage charge cannot be converted to Token Bank points: {error}"
                    ))
                },
            )?;
        let command_points = cumulative_points
            .checked_sub(allocated)
            .ok_or_else(|| DomainError::new("Token Bank point allocation moved backwards"))?;
        command.debit_points = Some(command_points);
        cumulative = sum;
        allocated = cumulative_points;
    }
    Ok(())
}

/// The Token Bank points a single usage fact owes at the **configured** exchange
/// rate, for facts recorded outside the settlement allocation path (deferred /
/// recovery recorders, retries that rebuild a command from the request).
///
/// It applies the same "only rated and chargeable facts are charged" rule as
/// [`allocate_request_debit_points_for_charge`] and then converts the recorded
/// cash amount with [`configured_token_points_for_charge`]. The previous
/// fallback used the hardcoded 10-points-per-major-unit conversion, which
/// silently priced every non-CNY fact wrong: a 0.002 CNY request that settles
/// at the configured 10 CNY→points rate became 0 at the wallet. Returning
/// `None` keeps the historical "no displayable value" behaviour only when the
/// amount genuinely cannot be parsed.
pub fn allocated_debit_points_for_command(
    command: &GatewayUsageRecordCommand,
    settings: &RechargeSettingsModel,
) -> Option<i64> {
    if command.decision_status != "rated" || command.billability != "chargeable" {
        return Some(0);
    }
    configured_token_points_for_charge(
        &command.customer_charge_amount,
        &command.currency,
        settings,
    )
}

impl GatewayUsageRecordCommand {
    pub fn validate(&self) -> DomainResult<()> {
        self.trace_command().validate()?;
        non_negative_i32("modality", self.modality)?;
        non_negative_i32("usage_type", self.usage_type)?;
        validate_text_width("catalog_key", &self.catalog_key, 256)?;
        required_text("billing_meter_code", &self.billing_meter_code, 64)?;
        required_text("decision_status", &self.decision_status, 32)?;
        required_text("billability", &self.billability, 32)?;
        required_text("reason_code", &self.reason_code, 96)?;
        validate_text_width("pricing_plan_code", &self.pricing_plan_code, 64)?;
        validate_optional_text_width("strategy_code", self.strategy_code.as_deref(), 32)?;

        for (field, value) in [
            ("request_count", self.request_count),
            ("result_count", self.result_count),
            ("item_count", self.item_count),
            ("character_count", self.character_count),
            ("image_count", self.image_count),
        ] {
            non_negative_i64(field, value)?;
        }

        for (field, value) in [
            ("billable_quantity", self.billable_quantity.as_str()),
            ("rated_quantity", self.rated_quantity.as_str()),
            ("base_input_unit_price", self.base_input_unit_price.as_str()),
            (
                "base_output_unit_price",
                self.base_output_unit_price.as_str(),
            ),
            ("cache_read_unit_price", self.cache_read_unit_price.as_str()),
            ("rate_multiplier", self.rate_multiplier.as_str()),
            ("reference_multiplier", self.reference_multiplier.as_str()),
            (
                "official_reference_amount",
                self.official_reference_amount.as_str(),
            ),
            (
                "customer_charge_amount",
                self.customer_charge_amount.as_str(),
            ),
            ("upstream_cost_amount", self.upstream_cost_amount.as_str()),
        ] {
            non_negative_decimal(field, value)?;
        }
        positive_decimal_value("unit_size", &self.unit_size)?;
        validate_optional_non_negative_decimal("audio_seconds", self.audio_seconds.as_deref())?;
        validate_optional_non_negative_decimal("video_seconds", self.video_seconds.as_deref())?;
        validate_json_array(
            "billing_components",
            &self.billing_components,
            MAX_PRICING_SNAPSHOT_BYTES,
        )?;
        validate_json_object(
            "pricing_snapshot",
            &self.pricing_snapshot,
            MAX_PRICING_SNAPSHOT_BYTES,
        )?;
        if let Some(official_rate) = self.official_rate.as_ref() {
            official_rate.validate()?;
            if let Some(identity) = official_rate.record_identity.as_ref() {
                identity.validate()?;
            }
        }
        match (self.decision_status.as_str(), self.billability.as_str()) {
            ("rated", "chargeable") => {
                required_text("currency", &self.currency, 10)?;
                required_text("pricing_plan_code", &self.pricing_plan_code, 64)?;
                if self.currency.len() != 3 {
                    return Err(DomainError::new(
                        "rated gateway usage currency must be a three-letter code",
                    ));
                }
                if self.strategy_code.is_none() {
                    return Err(DomainError::new(
                        "rated gateway usage requires a billing strategy",
                    ));
                }
                if self
                    .official_rate
                    .as_ref()
                    .is_none_or(|rate| rate.billability != "chargeable")
                {
                    return Err(DomainError::new(
                        "rated gateway usage requires a chargeable official rate",
                    ));
                }
                if self
                    .official_rate
                    .as_ref()
                    .and_then(|rate| rate.record_identity.as_ref())
                    .is_none()
                {
                    return Err(DomainError::new(
                        "rated gateway usage requires a complete persisted pricing identity",
                    ));
                }
            }
            ("non_chargeable", "free" | "not_applicable") => {
                if self.official_rate.is_none() {
                    return Err(DomainError::new(
                        "non-chargeable gateway usage requires the matched official rate",
                    ));
                }
            }
            ("unrated", "chargeable" | "unknown") => {}
            _ => {
                return Err(DomainError::new(
                    "gateway usage decision status and billability are inconsistent",
                ));
            }
        }
        Ok(())
    }

    pub fn apply_quantity(&mut self, quantity: GatewayUsageQuantity) {
        self.billable_quantity = quantity.billable_quantity;
        self.rated_quantity = self.billable_quantity.clone();
        self.request_count = quantity.request_count;
        self.result_count = quantity.result_count;
        self.item_count = quantity.item_count;
        self.character_count = quantity.character_count;
        self.image_count = quantity.image_count;
        self.audio_seconds = quantity.audio_seconds;
        self.video_seconds = quantity.video_seconds;
    }

    pub fn with_quantity(mut self, quantity: GatewayUsageQuantity) -> Self {
        self.apply_quantity(quantity);
        self
    }

    pub fn trace_command(&self) -> GatewayRequestTraceCommand {
        GatewayRequestTraceCommand {
            request_id: self.request_id.clone(),
            trace_id: self.trace_id.clone(),
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            user_id: self.user_id,
            usage_attribution: self.usage_attribution.clone(),
            billing_owner: self.billing_owner,
            billing_owner_name: self.billing_owner_name.clone(),
            api_key_id: self.api_key_id,
            api_key_name_snapshot: self.api_key_name_snapshot.clone(),
            account_group_id: self.account_group_id,
            upstream_account_group_snapshot: self.upstream_account_group_snapshot.clone(),
            catalog_key: self.catalog_key.clone(),
            requested_model: self.requested_model.clone(),
            requested_model_catalog_key: self.requested_model_catalog_key.clone(),
            supplier_code: self.supplier_code.clone(),
            account_id: self.account_id,
            provider_model: self.provider_model.clone(),
            provider_native_model: self.provider_native_model.clone(),
            region_code: self.region_code.clone(),
            request_path: self.request_path.clone(),
            http_method: self.http_method.clone(),
            user_agent: self.user_agent.clone(),
            client_ip: self.client_ip.clone(),
            http_status: Some(self.http_status),
            streaming: self.streaming,
            prompt_tokens: self.prompt_tokens,
            completion_tokens: self.completion_tokens,
            cached_tokens: self.cached_tokens,
            total_tokens: self.total_tokens,
            latency_ms: self.latency_ms,
            ttft_ms: self.ttft_ms,
            provider_error_code: self.provider_error_code.clone(),
            error_type: self.error_type.clone(),
            error_message_masked: self.error_message_masked.clone(),
        }
    }
}

fn non_negative_i64(field: &str, value: i64) -> DomainResult<()> {
    if value < 0 {
        return Err(DomainError::new(format!("{field} must be non-negative")));
    }
    Ok(())
}

fn non_negative_i32(field: &str, value: i64) -> DomainResult<()> {
    non_negative_i64(field, value)?;
    if value > i64::from(i32::MAX) {
        return Err(DomainError::new(format!(
            "{field} must not exceed {}",
            i32::MAX
        )));
    }
    Ok(())
}

fn validate_optional_non_negative_i32(field: &str, value: Option<i64>) -> DomainResult<()> {
    if let Some(value) = value {
        non_negative_i32(field, value)?;
    }
    Ok(())
}

fn validate_http_status(value: Option<u16>) -> DomainResult<()> {
    if let Some(value) = value {
        if !(100..=599).contains(&value) {
            return Err(DomainError::new(
                "http_status must be between 100 and 599".to_owned(),
            ));
        }
    }
    Ok(())
}

fn required_text(field: &str, value: &str, max_characters: usize) -> DomainResult<()> {
    if value.is_empty() || value.trim() != value {
        return Err(DomainError::new(format!(
            "{field} must be non-empty and must not contain surrounding whitespace"
        )));
    }
    validate_text_width(field, value, max_characters)
}

fn validate_text_width(field: &str, value: &str, max_characters: usize) -> DomainResult<()> {
    if value.chars().nth(max_characters).is_some() {
        return Err(DomainError::new(format!(
            "{field} must not exceed {max_characters} characters"
        )));
    }
    Ok(())
}

fn validate_optional_text_width(
    field: &str,
    value: Option<&str>,
    max_characters: usize,
) -> DomainResult<()> {
    if let Some(value) = value {
        validate_text_width(field, value, max_characters)?;
    }
    Ok(())
}

fn validate_optional_snapshot_text(
    field: &str,
    value: Option<&str>,
    max_characters: usize,
) -> DomainResult<()> {
    let Some(value) = value else {
        return Ok(());
    };
    required_text(field, value, max_characters)
}

pub fn hash_optional_text(value: Option<&str>) -> Option<String> {
    let value = value?.as_bytes();
    let mut hasher = Sha256::new();
    hasher.update(value);
    Some(hex::encode(hasher.finalize()))
}

fn non_negative_decimal(field: &str, value: &str) -> DomainResult<()> {
    validate_decimal_input_length(field, value)?;
    let decimal = DecimalValue::parse(value).map_err(|error| {
        DomainError::new(format!(
            "{field} must be a non-negative decimal value: {error}"
        ))
    })?;
    if decimal < DecimalValue::ZERO {
        return Err(DomainError::new(format!(
            "{field} must be a non-negative decimal value"
        )));
    }
    Ok(())
}

fn validate_optional_non_negative_decimal(field: &str, value: Option<&str>) -> DomainResult<()> {
    if let Some(value) = value {
        non_negative_decimal(field, value)?;
    }
    Ok(())
}

fn validate_decimal_input_length(field: &str, value: &str) -> DomainResult<()> {
    if value.len() > DECIMAL_INPUT_MAX_BYTES {
        return Err(DomainError::new(format!(
            "{field} must not exceed {DECIMAL_INPUT_MAX_BYTES} bytes"
        )));
    }
    Ok(())
}

fn validate_json_object(field: &str, value: &str, max_bytes: i32) -> DomainResult<()> {
    if value.len() > max_bytes as usize {
        return Err(DomainError::new(format!(
            "{field} must not exceed {max_bytes} bytes"
        )));
    }
    let mut deserializer = serde_json::Deserializer::from_str(value);
    IgnoredAny::deserialize(&mut deserializer)
        .and_then(|_| deserializer.end())
        .map_err(|_| DomainError::new(format!("{field} must be valid JSON")))?;
    if !value.trim_start().starts_with('{') {
        return Err(DomainError::new(format!("{field} must be a JSON object")));
    }
    Ok(())
}

fn validate_json_array(field: &str, value: &str, max_bytes: i32) -> DomainResult<()> {
    if value.len() > usize::try_from(max_bytes).unwrap_or(usize::MAX) {
        return Err(DomainError::new(format!(
            "{field} exceeds the maximum size of {max_bytes} bytes"
        )));
    }
    let value: serde_json::Value = serde_json::from_str(value)
        .map_err(|error| DomainError::new(format!("{field} must be valid JSON: {error}")))?;
    if !value.is_array() {
        return Err(DomainError::new(format!("{field} must be a JSON array")));
    }
    Ok(())
}

fn positive_i64(field: &str, value: i64) -> DomainResult<()> {
    if value <= 0 {
        return Err(DomainError::new(format!("{field} must be positive")));
    }
    Ok(())
}

fn integer_quantity(field: &str, value: &str) -> DomainResult<i64> {
    let value = value.trim();
    let quantity = value.parse::<i64>().map_err(|_| {
        DomainError::new(format!("{field} must be a non-negative integer quantity"))
    })?;
    non_negative_i64(field, quantity)?;
    Ok(quantity)
}

fn positive_integer_quantity(field: &str, value: &str) -> DomainResult<i64> {
    let quantity = integer_quantity(field, value)?;
    positive_i64(field, quantity)?;
    Ok(quantity)
}

fn positive_decimal_value(field: &str, value: &str) -> DomainResult<DecimalValue> {
    validate_decimal_input_length(field, value)?;
    let decimal = DecimalValue::parse(value).map_err(|error| {
        DomainError::new(format!(
            "{field} must be a positive decimal quantity: {error}"
        ))
    })?;
    if decimal <= DecimalValue::ZERO {
        return Err(DomainError::new(format!(
            "{field} must be a positive decimal quantity"
        )));
    }
    Ok(decimal)
}

fn positive_decimal(field: &str, value: &str) -> DomainResult<String> {
    positive_decimal_value(field, value).map(|decimal| decimal.to_fixed_string(12))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn official_rate(calculation_mode: &str, unit_size: &str) -> GatewayOfficialRateReference {
        GatewayOfficialRateReference {
            record_identity: None,
            price_book_code: "test-official-book".to_owned(),
            rate_hash: "test-rate-hash".to_owned(),
            product_code: "model-inference".to_owned(),
            operation_code: "responses.create".to_owned(),
            billability: "chargeable".to_owned(),
            charge_timing: "usage_reported".to_owned(),
            calculation_mode: calculation_mode.to_owned(),
            quantity_aggregation: "sum".to_owned(),
            unit_size: unit_size.to_owned(),
            unit_price: "0.01".to_owned(),
            plan_unit_price: "0.01".to_owned(),
            rated_reference_unit_price: "0.01".to_owned(),
            rated_unit_price: "0.01".to_owned(),
            rated_procurement_unit_price: Some("0.01".to_owned()),
            minimum_quantity: "0".to_owned(),
            quantity_step: None,
            conditions: Vec::new(),
            tiers: Vec::new(),
            formula: None,
        }
    }

    #[test]
    fn usage_attribution_requires_explicit_resolution_and_seat_evidence() {
        let resolved = GatewayUsageAttribution::resolved(10, 20, 1_000);
        resolved
            .validate()
            .expect("API-key attribution must resolve");

        let unresolved = GatewayUsageAttribution::unresolved(10, 20, "seat_lookup_failed");
        unresolved
            .validate()
            .expect("honest unresolved attribution must be valid");

        let mut missing_reason = unresolved.clone();
        missing_reason.reason_code = None;
        assert!(missing_reason.validate().is_err());

        let mut seat = resolved.clone();
        seat.seat_status = GatewaySeatAttributionStatus::Resolved;
        assert!(seat.validate().is_err());

        let mut membership_without_subscription = resolved.clone();
        membership_without_subscription.membership_seat_assignment_id =
            Some("membership-seat-1".to_owned());
        let mut blank_member = resolved.clone();
        blank_member.organization_member_id = Some("   ".to_owned());
        assert!(blank_member.validate().is_err());
        assert!(membership_without_subscription.validate().is_err());

        let mut seat_no_without_assignment = resolved.clone();
        seat_no_without_assignment.membership_subscription_id =
            Some("membership-subscription-1".to_owned());
        seat_no_without_assignment.membership_seat_no = Some(3);
        assert!(seat_no_without_assignment.validate().is_err());

        let mut status_without_subscription = resolved.clone();
        status_without_subscription.membership_subscription_status = Some("active".to_owned());
        assert!(status_without_subscription.validate().is_err());

        let mut membership_complete = resolved.clone();
        membership_complete.membership_subscription_id =
            Some("membership-subscription-1".to_owned());
        membership_complete.membership_seat_assignment_id =
            Some("membership-seat-1".to_owned());
        membership_complete.membership_seat_no = Some(3);
        membership_complete.membership_subscription_status = Some("active".to_owned());
        membership_complete
            .validate()
            .expect("consistent membership team-seat evidence must pass");

        seat.application_id = Some("app-installation".to_owned());
        seat.enterprise_order_id = Some("enterprise-order".to_owned());
        seat.seat_id = Some("seat-opaque-id".to_owned());
        seat.seat_assigned_at_epoch_millis = Some(900);
        seat.seat_allocation_method = Some("manual".to_owned());
        seat.validate().expect("manual seat evidence must resolve");

        seat.seat_policy_id = Some("department-policy".to_owned());
        assert!(seat.validate().is_err());

        seat.seat_policy_id = None;
        seat.seat_allocation_method = Some("department_login".to_owned());
        assert!(seat.validate().is_err());
        seat.seat_policy_id = Some("department-policy".to_owned());
        seat.validate()
            .expect("department seat evidence must resolve");

        seat.status = GatewayUsageAttributionStatus::Unresolved;
        assert!(seat.validate().is_err());
    }

    #[test]
    fn official_rate_accepts_flat_mode_only_with_a_unit_base() {
        official_rate("flat", "1")
            .validate()
            .expect("flat official rate with unit base must pass");

        let error = official_rate("flat", "2")
            .validate()
            .expect_err("flat official rate with a non-unit base must fail");
        assert!(error
            .to_string()
            .contains("flat gateway usage official rate unit_size must equal one"));
    }

    #[test]
    fn pricing_snapshot_is_bounded_by_utf8_bytes_before_json_parsing() {
        validate_json_object("pricing_snapshot", "{}", MAX_PRICING_SNAPSHOT_BYTES)
            .expect("small object must pass");

        let oversized = format!(
            "{{\"value\":\"{}\"}}",
            "x".repeat(MAX_PRICING_SNAPSHOT_BYTES as usize)
        );
        let error =
            validate_json_object("pricing_snapshot", &oversized, MAX_PRICING_SNAPSHOT_BYTES)
                .expect_err("oversized object must fail before parsing");
        assert!(error.to_string().contains("must not exceed 16384 bytes"));

        let multibyte = format!("{{\"value\":\"{}\"}}", "\u{754c}".repeat(5_500));
        assert!(multibyte.chars().count() < MAX_PRICING_SNAPSHOT_BYTES as usize);
        assert!(
            validate_json_object("pricing_snapshot", &multibyte, MAX_PRICING_SNAPSHOT_BYTES,)
                .is_err()
        );
    }

    #[test]
    fn token_points_for_decimal_is_exact_via_shared_math() {
        // amount × 10 points × 1e6 micro/point = ceil(amount × 1e7) micro.
        assert_eq!(
            token_points_for_decimal(DecimalValue::parse("1").unwrap()),
            Some(10_000_000)
        );
        assert_eq!(
            token_points_for_decimal(DecimalValue::parse("0.000704").unwrap()),
            Some(7_040)
        );
        // A fractional micro boundary is ceiled (merchant never shortchanged).
        assert_eq!(
            token_points_for_decimal(DecimalValue::parse("1.00000001").unwrap()),
            Some(10_000_001)
        );
        assert_eq!(
            token_points_for_decimal(DecimalValue::parse("0").unwrap()),
            Some(0)
        );
    }

    #[test]
    fn token_points_for_decimal_matches_recharge_path_at_default_rate() {
        // The legacy default-rate path (amount × 10) and the configured recharge
        // path (base 10 points / CNY at rate 1) must agree to the micro.
        let settings = RechargeSettingsModel {
            base_currency_code: "CNY".to_owned(),
            base_points_per_cny: "10".to_owned(),
            currency_to_cny_rates: std::collections::BTreeMap::from([(
                "CNY".to_owned(),
                "1".to_owned(),
            )]),
        };
        let amount = "123.456789";
        let legacy = token_points_for_decimal(DecimalValue::parse(amount).unwrap()).unwrap();
        let recharge = token_points_for_charge(amount, "CNY", &settings).unwrap();
        assert_eq!(legacy, recharge);
    }
}
