use crate::application::AuthenticatedApiKeyContext;
use crate::domain::BillingOwnerKind;
use crate::ports::{
    BillingSubjectSource, GatewaySeatAttributionStatus, GatewayUsageAttribution,
    GatewayUsageAttributionStatus, ResolvedBillingSubject,
};

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum InvocationAuthType {
    GatewayApiKey,
    AppSession,
    AdminSubject,
    InternalService,
    AnonymousFree,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationSubject {
    pub auth_type: InvocationAuthType,
    pub api_key_id: Option<i64>,
    pub api_key_name_snapshot: Option<String>,
    pub tenant_id: i64,
    /// 授权主体组织（key 自身归属），驱动路由授权 scope；计费判定不改写。
    pub organization_id: i64,
    pub user_id: i64,
    /// 计费主体组织：团队计费时为团队 org id，个人计费时为 0。
    pub billing_organization_id: i64,
    /// 计费主体类型（钱包定位与 usage 归因依据）。
    pub billing_owner: BillingOwnerKind,
    pub account_group_id: Option<i64>,
    pub account_group_code: Option<String>,
    pub pricing_plan_code: Option<String>,
    pub roles: Vec<String>,
    pub scopes: Vec<String>,
    pub session_usage_attribution: Option<GatewayUsageAttribution>,
}

impl InvocationSubject {
    pub fn from_api_key_context(context: AuthenticatedApiKeyContext) -> Self {
        Self {
            auth_type: InvocationAuthType::GatewayApiKey,
            api_key_id: Some(context.api_key_id),
            api_key_name_snapshot: Some(context.api_key_name_snapshot),
            tenant_id: context.tenant_id,
            organization_id: context.organization_id,
            user_id: context.user_id,
            // 默认保持既有行为：个人主体、钱包按 key 自身 org/user 定位。
            // 计费主体解析（BillingSubjectResolver）成功后由
            // apply_billing_resolution 覆盖。
            billing_organization_id: 0,
            billing_owner: BillingOwnerKind::Personal,
            account_group_id: Some(context.group_id),
            account_group_code: Some(context.group_code),
            pricing_plan_code: Some(context.pricing_plan_code),
            roles: Vec::new(),
            scopes: Vec::new(),
            session_usage_attribution: None,
        }
    }

    pub fn from_app_session_context(
        context: AuthenticatedApiKeyContext,
        usage_attribution: GatewayUsageAttribution,
    ) -> Self {
        let mut subject = Self::from_api_key_context(context);
        subject.auth_type = InvocationAuthType::AppSession;
        subject.session_usage_attribution = Some(
            if usage_attribution.status == GatewayUsageAttributionStatus::LegacyUnresolved {
                GatewayUsageAttribution::unresolved(
                    subject.organization_id,
                    subject.organization_id,
                    "active_enterprise_seat_unresolved",
                )
            } else {
                usage_attribution
            },
        );
        subject
    }

    /// 应用计费主体解析结果。
    ///
    /// 仅当解析为团队主体时改写计费组织；个人主体维持默认值（钱包定位
    /// 与既有行为完全一致）。
    pub fn apply_billing_resolution(&mut self, resolution: &ResolvedBillingSubject) {
        match resolution.kind {
            BillingOwnerKind::Organization => {
                self.billing_owner = BillingOwnerKind::Organization;
                self.billing_organization_id = resolution.organization_id;
                let organization_name_snapshot = resolution.organization_name_snapshot.clone();
                // Membership team-seat evidence rides on the immutable
                // usage-attribution snapshot. An existing session snapshot
                // (which carries IAM enterprise-seat attribution) keeps its
                // own status and seat fields; any other organization billing
                // attribution gets a resolved snapshot that `usage_attribution`
                // stamps with the request resolution time. The organization
                // name snapshot is filled for both auth-token sessions and API
                // keys so usage facts and request traces keep complete
                // organization statistics on every credential channel.
                match self.session_usage_attribution.as_mut() {
                    Some(attribution) => {
                        if attribution.billing_organization_name_snapshot.is_none() {
                            attribution.billing_organization_name_snapshot =
                                organization_name_snapshot.clone();
                        }
                        if attribution.authorization_organization_name_snapshot.is_none()
                            && self.organization_id == self.billing_organization_id
                        {
                            attribution.authorization_organization_name_snapshot =
                                organization_name_snapshot;
                        }
                        if let Some(admission) = resolution.team_seat_admission.as_ref() {
                            attribution.apply_membership_team_seat(admission);
                        }
                    }
                    None => {
                        if let Some(admission) = resolution.team_seat_admission.as_ref() {
                            let mut attribution = GatewayUsageAttribution::resolved(
                                self.organization_id,
                                self.billing_organization_id,
                                0,
                            );
                            attribution.billing_organization_name_snapshot =
                                organization_name_snapshot.clone();
                            if self.organization_id == self.billing_organization_id {
                                attribution.authorization_organization_name_snapshot =
                                    organization_name_snapshot;
                            }
                            attribution.apply_membership_team_seat(admission);
                            self.session_usage_attribution = Some(attribution);
                        }
                    }
                }
            }
            BillingOwnerKind::Personal => {
                self.billing_owner = BillingOwnerKind::Personal;
                self.billing_organization_id = 0;
            }
        }
    }

    pub fn usage_attribution(&self, resolved_at_epoch_millis: i64) -> GatewayUsageAttribution {
        let billing_organization_id = match self.billing_owner {
            BillingOwnerKind::Organization => self.billing_organization_id,
            BillingOwnerKind::Personal => self.organization_id,
        };
        let attribution = if let Some(mut attribution) = self.session_usage_attribution.clone() {
            attribution.authorization_organization_id = self.organization_id;
            attribution.billing_organization_id = billing_organization_id;
            if attribution.status == GatewayUsageAttributionStatus::Resolved {
                attribution.resolved_at_epoch_millis = Some(resolved_at_epoch_millis);
            }
            attribution
        } else {
            let mut attribution = GatewayUsageAttribution::resolved(
                self.organization_id,
                billing_organization_id,
                resolved_at_epoch_millis,
            );
            attribution.billing_organization_name_snapshot = None;
            if self.auth_type == InvocationAuthType::AnonymousFree {
                attribution.status = GatewayUsageAttributionStatus::Unresolved;
                attribution.reason_code = Some("anonymous_user_unresolved".to_owned());
                attribution.resolved_at_epoch_millis = None;
            }
            if self.auth_type == InvocationAuthType::AppSession {
                attribution.status = GatewayUsageAttributionStatus::Unresolved;
                attribution.seat_status = GatewaySeatAttributionStatus::Unresolved;
                attribution.reason_code = Some("active_enterprise_seat_unresolved".to_owned());
                attribution.resolved_at_epoch_millis = None;
            }
            attribution
        };
        attribution
    }

    /// 计费主体来源标签（usage 归因审计用；个人默认行为无解析来源）。
    pub fn billing_source_label(&self) -> &'static str {
        match self.billing_owner {
            BillingOwnerKind::Personal => "default_personal",
            BillingOwnerKind::Organization => BillingSubjectSource::KeyBound.as_str(),
        }
    }

    /// 内部网关请求的 subject：与外部 API Key 同源，但 auth_type 标记为
    /// InternalService，供管道区分内部/外部调用以应用差异化策略。
    pub fn from_internal_api_key_context(context: AuthenticatedApiKeyContext) -> Self {
        let mut subject = Self::from_api_key_context(context);
        subject.auth_type = InvocationAuthType::InternalService;
        subject
    }

    pub fn anonymous_free(tenant_id: i64, organization_id: i64) -> Self {
        Self {
            auth_type: InvocationAuthType::AnonymousFree,
            api_key_id: None,
            api_key_name_snapshot: None,
            tenant_id,
            organization_id,
            user_id: 0,
            billing_organization_id: 0,
            billing_owner: BillingOwnerKind::Personal,
            account_group_id: None,
            account_group_code: None,
            pricing_plan_code: None,
            roles: Vec::new(),
            scopes: Vec::new(),
            session_usage_attribution: None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn context() -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            api_key_id: 0,
            api_key_name_snapshot: "session".to_owned(),
            tenant_id: 1,
            organization_id: 2,
            user_id: 3,
            group_id: 4,
            group_code: "group".to_owned(),
            pricing_plan_code: "plan".to_owned(),
        }
    }

    #[test]
    fn app_session_preserves_verified_seat_while_applying_billing_owner() {
        let mut attribution = GatewayUsageAttribution::resolved(2, 2, 1_000);
        attribution.application_id = Some("app-1".to_owned());
        attribution.enterprise_order_id = Some("order-1".to_owned());
        attribution.enterprise_order_no = Some("EO-1".to_owned());
        attribution.seat_id = Some("seat-1".to_owned());
        attribution.seat_assigned_at_epoch_millis = Some(900);
        attribution.seat_allocation_method = Some("manual".to_owned());
        attribution.seat_status = GatewaySeatAttributionStatus::Resolved;
        let mut subject = InvocationSubject::from_app_session_context(context(), attribution);
        subject.billing_owner = BillingOwnerKind::Organization;
        subject.billing_organization_id = 9;

        let usage = subject.usage_attribution(2_000);

        assert_eq!(usage.authorization_organization_id, 2);
        assert_eq!(usage.billing_organization_id, 9);
        assert_eq!(usage.seat_id.as_deref(), Some("seat-1"));
        assert_eq!(usage.resolved_at_epoch_millis, Some(2_000));
        usage.validate().expect("valid session attribution");
    }

    #[test]
    fn team_seat_admission_evidence_is_captured_in_usage_attribution() {
        let mut subject = InvocationSubject::from_api_key_context(context());
        let resolution = ResolvedBillingSubject::team(
            9,
            Some("Team".to_owned()),
            BillingSubjectSource::KeyBound,
        )
        .with_team_seat_admission(crate::ports::TeamSeatAdmission {
            subscription_id: "subscription-1".to_owned(),
            seat_assignment_id: "seat-assignment-1".to_owned(),
            seat_no: 2,
            subscription_status: "active".to_owned(),
            organization_member_id: Some("org-member-9".to_owned()),
        });
        subject.apply_billing_resolution(&resolution);

        let usage = subject.usage_attribution(2_000);

        assert_eq!(usage.authorization_organization_id, 2);
        assert_eq!(usage.billing_organization_id, 9);
        assert_eq!(
            usage.membership_subscription_id.as_deref(),
            Some("subscription-1")
        );
        assert_eq!(
            usage.membership_seat_assignment_id.as_deref(),
            Some("seat-assignment-1")
        );
        assert_eq!(
            usage.commerce_subscription_id.as_deref(),
            Some("subscription-1")
        );
        assert_eq!(usage.organization_member_id.as_deref(), Some("org-member-9"));
        // Membership evidence must not be reported as an IAM enterprise seat.
        assert_eq!(usage.seat_id, None);
        assert_eq!(
            usage.seat_status,
            GatewaySeatAttributionStatus::NotApplicable
        );
        assert_eq!(usage.resolved_at_epoch_millis, Some(2_000));
        usage
            .validate()
            .expect("valid membership-team-seat attribution");
    }

    #[test]
    fn auth_token_session_inherits_organization_name_and_membership_seat_evidence() {
        let mut subject = InvocationSubject::from_app_session_context(
            context(),
            GatewayUsageAttribution::resolved(2, 2, 1_000),
        );
        let resolution = ResolvedBillingSubject::team(
            2,
            Some("Acme Org".to_owned()),
            BillingSubjectSource::KeyBound,
        )
        .with_team_seat_admission(crate::ports::TeamSeatAdmission {
            subscription_id: "subscription-2".to_owned(),
            seat_assignment_id: "seat-assignment-2".to_owned(),
            seat_no: 4,
            subscription_status: "active".to_owned(),
            organization_member_id: Some("org-member-2".to_owned()),
        });
        subject.apply_billing_resolution(&resolution);

        let usage = subject.usage_attribution(2_000);

        assert_eq!(
            usage.billing_organization_name_snapshot.as_deref(),
            Some("Acme Org")
        );
        assert_eq!(
            usage.authorization_organization_name_snapshot.as_deref(),
            Some("Acme Org")
        );
        assert_eq!(
            usage.membership_subscription_id.as_deref(),
            Some("subscription-2")
        );
        assert_eq!(
            usage.membership_seat_assignment_id.as_deref(),
            Some("seat-assignment-2")
        );
        assert_eq!(usage.membership_seat_no, Some(4));
        assert_eq!(
            usage.organization_member_id.as_deref(),
            Some("org-member-2")
        );
        usage.validate().expect("valid attribution");
    }

    #[test]
    fn anonymous_usage_does_not_claim_a_resolved_user() {
        let usage = InvocationSubject::anonymous_free(1, 2).usage_attribution(1_000);

        assert_eq!(usage.status, GatewayUsageAttributionStatus::Unresolved);
        assert_eq!(
            usage.seat_status,
            GatewaySeatAttributionStatus::NotApplicable
        );
        assert_eq!(
            usage.reason_code.as_deref(),
            Some("anonymous_user_unresolved")
        );
        usage.validate().expect("valid anonymous attribution");
    }
}
