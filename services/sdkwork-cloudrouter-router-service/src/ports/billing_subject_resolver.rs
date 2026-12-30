//! 计费主体解析端口。
//!
//! 网关在 API key / 登录令牌鉴权成功后调用本端口，把 (tenant_id,
//! organization_id, user_id) 解析为本次请求的计费主体（个人钱包 or 团队
//! 钱包）。权威来源是 IAM 模块的 `iam_organization_membership`：网关直接读取
//! active 组织成员关系，并在 Rust 侧通过 `organization_scope_id` 将原始
//! IAM 组织 id（`iamorg-<uuid>` 或数值 snowflake）投影为规范数值 scope。
//! 历史投影表 `iam_gateway_membership` 已退役，不再读取或维护。
//!
//! 作用域规则（API_SPEC §10.4）：凭证 `organization_id == 0`（TENANT 登录
//! 或未绑定组织的 Key）固定为租户级个人计费桶，不得从成员关系列表推导
//! 组织；`organization_id > 0` 的凭证只有在该组织是用户 active 成员时才
//! 解析为团队计费。

use std::future::Future;
use std::pin::Pin;

use crate::application::AuthenticatedApiKeyContext;
use crate::domain::BillingOwnerKind;
use crate::ports::TeamSeatAdmission;

/// 计费主体解析失败类型。
///
/// - `MembershipRequired`：key 显式绑定了组织，但用户当前不是该组织的
///   有效成员。对齐行业行为（OpenAI：移出组织后 key 立即失效），必须
///   显式拒绝而不是静默转个人计费。
/// - `Transient`：IAM 成员关系读取等暂时不可用错误，调用方对个人主体可回
///   退个人计费并记录告警，对组织主体必须 fail-closed。
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum BillingSubjectError {
    MembershipRequired { organization_id: i64 },
    /// Organization team traffic has no valid commercial membership team seat.
    /// The reason code comes from the membership seat admission port.
    TeamSeatRequired {
        organization_id: i64,
        reason_code: &'static str,
    },
    /// The membership seat resolver is missing or failed. Organization team
    /// traffic fails closed; it is never reclassified as personal billing.
    TeamSeatUnavailable {
        organization_id: i64,
        message: String,
    },
    Transient(String),
}

impl BillingSubjectError {
    pub fn message(&self) -> String {
        match self {
            Self::MembershipRequired { organization_id } => format!(
                "api key is bound to organization {organization_id} but the user is not an active member"
            ),
            Self::TeamSeatRequired {
                organization_id,
                reason_code,
            } => format!(
                "organization {organization_id} team traffic requires an active membership team seat ({reason_code})"
            ),
            Self::TeamSeatUnavailable {
                organization_id,
                message,
            } => format!(
                "organization {organization_id} membership team seat admission is unavailable: {message}"
            ),
            Self::Transient(message) => message.clone(),
        }
    }
}

/// 计费主体的判定来源，用于审计与可观测性。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BillingSubjectSource {
    /// 凭证显式绑定组织（组织登录或团队上下文创建的 key）。
    KeyBound,
    /// 租户级/未绑定组织凭证的默认个人计费桶。
    ExplicitPersonal,
}

impl BillingSubjectSource {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::KeyBound => "key_bound",
            Self::ExplicitPersonal => "explicit_personal",
        }
    }
}

/// 解析结果：计费主体 + 团队上下文快照。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResolvedBillingSubject {
    pub kind: BillingOwnerKind,
    /// 团队计费时为团队组织 id，个人计费时为 0。
    pub organization_id: i64,
    /// 团队名称快照（写入 usage 归因列；个人计费为 None）。
    pub organization_name_snapshot: Option<String>,
    pub source: BillingSubjectSource,
    /// Membership-team-seat evidence captured while resolving this organization
    /// billing subject. `None` for personal subjects and for organization
    /// subjects resolved without the commercial seat gate (tests only).
    pub team_seat_admission: Option<TeamSeatAdmission>,
    /// Explicit server-owned BYOK classification for organization traffic.
    ///
    /// Set only by the account billing policy gate when `acct_billing_policy`
    /// resolves `ChargeMode::Byok` for this subject. It is never read from a
    /// request field. The OpenAI relay path uses it to avoid creating a
    /// customer charge that the team Credits gate already waived.
    pub byok_exempt: bool,
}

impl ResolvedBillingSubject {
    /// 个人计费结果（保持既有行为：钱包按 key 自身的 org/user 定位）。
    pub fn personal() -> Self {
        Self {
            kind: BillingOwnerKind::Personal,
            organization_id: 0,
            organization_name_snapshot: None,
            source: BillingSubjectSource::ExplicitPersonal,
            team_seat_admission: None,
            byok_exempt: false,
        }
    }

    pub fn team(
        organization_id: i64,
        organization_name_snapshot: Option<String>,
        source: BillingSubjectSource,
    ) -> Self {
        Self {
            kind: BillingOwnerKind::Organization,
            organization_id,
            organization_name_snapshot,
            source,
            team_seat_admission: None,
            byok_exempt: false,
        }
    }

    /// Attaches verified membership team-seat evidence to an admitted
    /// organization billing subject.
    pub fn with_team_seat_admission(mut self, admission: TeamSeatAdmission) -> Self {
        self.team_seat_admission = Some(admission);
        self
    }

    /// Records the server-owned account-billing BYOK classification for this
    /// admitted organization subject.
    pub fn with_byok_exemption(mut self) -> Self {
        self.byok_exempt = true;
        self
    }
}

pub type BillingSubjectFuture<'a> =
    Pin<Box<dyn Future<Output = Result<ResolvedBillingSubject, BillingSubjectError>> + Send + 'a>>;

/// 计费主体解析端口。
///
/// 实现必须是无状态且可并发调用的；缓存（TTL、失效）由装饰器层负责，
/// 存储实现只负责单次真源读取。
pub trait BillingSubjectResolver: Send + Sync {
    fn resolve<'a>(&'a self, context: &'a AuthenticatedApiKeyContext) -> BillingSubjectFuture<'a>;
}
