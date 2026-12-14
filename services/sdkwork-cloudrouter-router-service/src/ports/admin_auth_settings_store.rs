use std::future::Future;
use std::pin::Pin;

use crate::domain::DomainResult;

pub type AdminAuthSettingsFuture<'a, T> =
    Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

/// Platform default lifetime of a login credential (`auth token`), in days.
///
/// The embedded IAM issuer signs every login session with the configured
/// lifetime, so an installation without an explicit auth-settings snapshot
/// keeps the historical 30-day session exactly as before.
pub const DEFAULT_AUTH_SESSION_TTL_DAYS: u32 = 30;
pub const MIN_AUTH_SESSION_TTL_DAYS: u32 = 1;
/// Upper bound shared with the token verifier
/// (`AppSessionConfig::MAX_SESSION_TTL_SECONDS`): a session may never be
/// configured to outlive the maximum lifetime a verifier accepts.
pub const MAX_AUTH_SESSION_TTL_DAYS: u32 = 30;
pub const SECONDS_PER_DAY: u64 = 86_400;

/// Converts a configured session lifetime in days to wire/session seconds.
pub fn auth_session_ttl_seconds(days: u32) -> u64 {
    u64::from(days).saturating_mul(SECONDS_PER_DAY)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminAuthSettingsSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub operator_id: i64,
    pub operator_type: i32,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AdminAuthVerificationPolicy {
    pub email_code_login_enabled: bool,
    pub email_registration_verification_required: bool,
    pub phone_code_login_enabled: bool,
    pub phone_registration_verification_required: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AdminAuthInviteCodePolicy {
    pub register_required: bool,
    pub login_required: bool,
}

/// Which account types the deployment's authentication surface offers.
///
/// "Personal" is the platform (tenant-level) account: one person signing in to
/// the deployment. "Enterprise" is an organization-scoped account: a person
/// signing in as a member of a verified organization. The two switches are
/// independent because a deployment may be personal-only, enterprise-only, or
/// offer both, and the same applies to self-service registration.
///
/// The defaults keep every existing installation working unchanged while the
/// product's default sign-in page offers registration for both account types:
/// personal login, personal registration, enterprise login, and enterprise
/// self-service registration stay available. An operator may close any channel
/// explicitly, and the registration endpoint enforces the saved policy.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminAuthAccountScopePolicy {
    pub personal_login_enabled: bool,
    pub enterprise_login_enabled: bool,
    pub personal_registration_enabled: bool,
    pub enterprise_registration_enabled: bool,
}

impl Default for AdminAuthAccountScopePolicy {
    fn default() -> Self {
        Self {
            personal_login_enabled: true,
            enterprise_login_enabled: true,
            personal_registration_enabled: true,
            enterprise_registration_enabled: true,
        }
    }
}

impl AdminAuthAccountScopePolicy {
    /// Restores the personal channel when a stored snapshot disables both
    /// account types.
    ///
    /// Leaving both login switches off would make the login page unreachable
    /// for every account, which is a configuration dead end rather than a
    /// policy. The personal channel is the always-available fallback the
    /// platform started with, so an invalid combination self-heals to it.
    pub fn normalized(mut self) -> Self {
        if !self.personal_login_enabled && !self.enterprise_login_enabled {
            self.personal_login_enabled = true;
        }
        // Registration may be fully disabled (both switches off); only a
        // login-less combination is a dead end, and that one self-heals above.
        self
    }

    /// True when at least one account type may sign in.
    pub fn any_login_enabled(&self) -> bool {
        self.personal_login_enabled || self.enterprise_login_enabled
    }
}

/// Scan-login association with one OAuth-managed WeChat official account.
///
/// The authoritative account record lives in the IAM OAuth data plane
/// (`iam_oauth_resource_account`, kind `official_account`); this snapshot keeps
/// the reference plus the labels the console renders when the catalog itself is
/// not loaded. Credentials are never copied here: the IAM account owns the
/// secret material, so an operator associates an existing account instead of
/// re-entering an AppID/secret pair per QR channel.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AdminAuthWechatOfficialAccount {
    /// IAM `iam_oauth_resource_account.id` the association points at.
    pub account_id: String,
    /// Catalog display name captured at association time.
    pub display_name: String,
    /// WeChat AppID captured at association time.
    pub app_id: String,
    /// WeChat original id (`gh_...`) captured at association time.
    pub original_id: String,
    /// Optional WeChat scene value encoded into the login QR.
    pub scene: String,
}

/// Scan-login association with one OAuth-managed WeChat mini program.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AdminAuthWechatMiniProgram {
    /// IAM `iam_oauth_resource_account.id` the association points at.
    pub account_id: String,
    /// Catalog display name captured at association time.
    pub display_name: String,
    /// WeChat AppID captured at association time.
    pub app_id: String,
    /// Mini-program page opened after the scan.
    pub path: String,
    /// Mini-program release channel the QR opens (`release`/`trial`/`develop`).
    pub env: String,
}

/// Per-deployment QR login channel configuration.
///
/// Each channel owns at most one association: the IAM scan-login surface keeps
/// exactly one account active per deployment, so a single reference per kind is
/// the whole configuration. `qr_login_type` on [`AdminAuthSettings`] selects
/// which association is live.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AdminAuthWechatSettings {
    /// Portal origin the login service composes the QR login URL from.
    ///
    /// The login path and its query are owned by the auth service, so the
    /// operator only chooses the deployment origin; an empty value resolves to
    /// the origin that serves the console.
    pub web_login_origin: String,
    pub official_account: Option<AdminAuthWechatOfficialAccount>,
    pub mini_program: Option<AdminAuthWechatMiniProgram>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminAuthSettings {
    pub left_rail_mode: String,
    pub login_methods: Vec<String>,
    pub oauth_login_enabled: bool,
    pub oauth_providers: Vec<String>,
    pub oauth_region: String,
    pub qr_login_enabled: bool,
    pub qr_login_type: String,
    /// Login credential (`auth token`) lifetime in days.
    pub session_ttl_days: u32,
    pub recovery_methods: Vec<String>,
    pub register_methods: Vec<String>,
    pub verification_policy: AdminAuthVerificationPolicy,
    pub invite_code_policy: AdminAuthInviteCodePolicy,
    pub account_scope_policy: AdminAuthAccountScopePolicy,
    pub wechat: AdminAuthWechatSettings,
}

impl Default for AdminAuthSettings {
    fn default() -> Self {
        Self {
            left_rail_mode: "highlights-only".to_owned(),
            login_methods: vec!["password".to_owned()],
            oauth_login_enabled: false,
            oauth_providers: Vec::new(),
            oauth_region: "mainland".to_owned(),
            qr_login_enabled: true,
            qr_login_type: "web".to_owned(),
            session_ttl_days: DEFAULT_AUTH_SESSION_TTL_DAYS,
            recovery_methods: vec!["email".to_owned(), "phone".to_owned()],
            register_methods: vec![
                "username".to_owned(),
                "email".to_owned(),
                "phone".to_owned(),
            ],
            verification_policy: AdminAuthVerificationPolicy::default(),
            invite_code_policy: AdminAuthInviteCodePolicy::default(),
            account_scope_policy: AdminAuthAccountScopePolicy::default(),
            wechat: AdminAuthWechatSettings::default(),
        }
    }
}

impl AdminAuthSettings {
    pub fn normalized(mut self) -> Self {
        if !matches!(
            self.left_rail_mode.as_str(),
            "auto" | "highlights-only" | "qr-only"
        ) {
            self.left_rail_mode = "highlights-only".to_owned();
        }
        if !matches!(self.oauth_region.as_str(), "mainland" | "overseas") {
            self.oauth_region = "mainland".to_owned();
        }
        self.qr_login_type = normalize_qr_login_type(&self.qr_login_type);
        // A persisted or imported value outside the supported window falls back
        // to the platform default instead of being silently clamped: the login
        // lifetime is a security policy and its effective value must be one the
        // operator actually chose.
        if !(MIN_AUTH_SESSION_TTL_DAYS..=MAX_AUTH_SESSION_TTL_DAYS).contains(&self.session_ttl_days)
        {
            self.session_ttl_days = DEFAULT_AUTH_SESSION_TTL_DAYS;
        }
        normalize_wechat_settings(&mut self.wechat);
        // A QR channel without its association cannot render a login QR. A
        // snapshot persisted before associations existed (standalone AppID /
        // secret entries) self-heals to the URL channel instead of surfacing a
        // channel the deployment can no longer serve.
        if !self.qr_channel_has_association() {
            self.qr_login_type = "web".to_owned();
        }

        sync_login_method(
            &mut self.login_methods,
            "emailCode",
            self.verification_policy.email_code_login_enabled,
        );
        sync_login_method(
            &mut self.login_methods,
            "phoneCode",
            self.verification_policy.phone_code_login_enabled,
        );
        self.login_methods = ordered_values(
            &self.login_methods,
            &["password", "emailCode", "phoneCode", "sessionBridge"],
        );
        if self.login_methods.is_empty() {
            self.login_methods.push("password".to_owned());
        }

        // An empty list is the explicit "flow disabled" state; only a missing
        // field falls back to the defaults (handled by the serde default).
        self.recovery_methods = ordered_values(&self.recovery_methods, &["email", "phone"]);
        self.register_methods =
            ordered_values(&self.register_methods, &["username", "email", "phone"]);
        self.account_scope_policy = self.account_scope_policy.normalized();

        if !self.qr_login_enabled && self.left_rail_mode == "qr-only" {
            self.left_rail_mode = "highlights-only".to_owned();
        }

        self
    }

    /// Whether the configured QR channel has the account association it needs.
    ///
    /// The `web` channel always resolves (it falls back to the current site
    /// origin), so only the WeChat channels can be unservable.
    pub fn qr_channel_has_association(&self) -> bool {
        match self.qr_login_type.as_str() {
            "official" => self.wechat.official_account.is_some(),
            "mini" => self.wechat.mini_program.is_some(),
            _ => true,
        }
    }
}

fn normalize_qr_login_type(value: &str) -> String {
    match value.trim() {
        "official" | "wechat_official_account" | "official_account" | "wechat-official" => {
            "official".to_owned()
        }
        "mini" | "wechat_mini_program" | "miniapp" | "wechat-mini-program" => "mini".to_owned(),
        "web" | "sdkwork_app" | "sdkwork-app" | "mobile_app" | "" => "web".to_owned(),
        _ => "web".to_owned(),
    }
}

fn normalize_wechat_settings(settings: &mut AdminAuthWechatSettings) {
    settings.web_login_origin = normalize_web_login_origin_snapshot(&settings.web_login_origin);
    settings.official_account = settings
        .official_account
        .take()
        .and_then(normalize_wechat_official_snapshot);
    settings.mini_program = settings
        .mini_program
        .take()
        .and_then(normalize_wechat_mini_snapshot);
}

fn normalize_wechat_official_snapshot(
    entry: AdminAuthWechatOfficialAccount,
) -> Option<AdminAuthWechatOfficialAccount> {
    let account_id = compact_ascii(&entry.account_id, 20);
    if account_id.is_empty() {
        return None;
    }
    Some(AdminAuthWechatOfficialAccount {
        account_id,
        display_name: compact_text(&entry.display_name, 64),
        app_id: compact_ascii(&entry.app_id, 64),
        original_id: compact_ascii(&entry.original_id, 64),
        scene: compact_ascii(&entry.scene, 64),
    })
}

fn normalize_wechat_mini_snapshot(
    entry: AdminAuthWechatMiniProgram,
) -> Option<AdminAuthWechatMiniProgram> {
    let account_id = compact_ascii(&entry.account_id, 20);
    if account_id.is_empty() {
        return None;
    }
    Some(AdminAuthWechatMiniProgram {
        account_id,
        display_name: compact_text(&entry.display_name, 64),
        app_id: compact_ascii(&entry.app_id, 64),
        path: normalize_mini_path_for_snapshot(&entry.path),
        env: match entry.env.trim() {
            "trial" => "trial".to_owned(),
            "develop" => "develop".to_owned(),
            _ => "release".to_owned(),
        },
    })
}

/// Keeps a persisted URL-channel origin only while it is still an http(s)
/// origin without a path; an unusable value degrades to "use the serving site
/// origin", which is the system default.
fn normalize_web_login_origin_snapshot(value: &str) -> String {
    let value = value.trim().trim_end_matches('/');
    if value.is_empty()
        || value.chars().count() > 255
        || !value
            .bytes()
            .all(|byte| (0x21..=0x7e).contains(&byte))
    {
        return String::new();
    }
    if !(value.starts_with("https://") || value.starts_with("http://")) {
        return String::new();
    }
    let authority = value
        .strip_prefix("https://")
        .or_else(|| value.strip_prefix("http://"))
        .unwrap_or_default();
    if authority.is_empty()
        || authority.contains('/')
        || authority.contains('?')
        || authority.contains('#')
        || authority.contains('@')
    {
        return String::new();
    }
    value.to_owned()
}

fn compact_ascii(value: &str, max_len: usize) -> String {
    value
        .trim()
        .chars()
        .filter(|ch| ch.is_ascii() && !ch.is_ascii_control())
        .take(max_len)
        .collect()
}

fn compact_text(value: &str, max_len: usize) -> String {
    value.trim().chars().take(max_len).collect()
}

fn normalize_mini_path_for_snapshot(value: &str) -> String {
    let value = value.trim().trim_start_matches('/');
    value
        .split(['?', '#'])
        .next()
        .unwrap_or_default()
        .chars()
        .filter(|ch| ch.is_ascii() && !ch.is_ascii_control())
        .take(128)
        .collect()
}

fn sync_login_method(methods: &mut Vec<String>, method: &str, enabled: bool) {
    if enabled {
        if !methods.iter().any(|item| item == method) {
            methods.push(method.to_owned());
        }
    } else {
        methods.retain(|item| item != method);
    }
}

fn ordered_values(values: &[String], allowed: &[&str]) -> Vec<String> {
    allowed
        .iter()
        .filter(|allowed_value| values.iter().any(|value| value == *allowed_value))
        .map(|value| (*value).to_owned())
        .collect()
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GetAdminAuthSettingsQuery {
    pub subject: AdminAuthSettingsSubject,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GetAdminAuthSettingsScopeQuery {
    pub tenant_code: Option<String>,
    pub organization_code: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UpdateAdminAuthSettingsCommand {
    pub subject: AdminAuthSettingsSubject,
    pub audit_log_uuid: String,
    pub config_snapshot_uuid: String,
    pub settings: AdminAuthSettings,
    pub request_id: String,
    pub requested_at: String,
}

pub trait AdminAuthSettingsStore {
    fn get_auth_settings<'a>(
        &'a self,
        query: GetAdminAuthSettingsQuery,
    ) -> AdminAuthSettingsFuture<'a, AdminAuthSettings>;

    fn get_auth_settings_for_scope<'a>(
        &'a self,
        query: GetAdminAuthSettingsScopeQuery,
    ) -> AdminAuthSettingsFuture<'a, AdminAuthSettings>;

    fn update_auth_settings<'a>(
        &'a self,
        command: UpdateAdminAuthSettingsCommand,
    ) -> AdminAuthSettingsFuture<'a, AdminAuthSettings>;
}

#[cfg(test)]
mod tests {
    use super::{
        auth_session_ttl_seconds, DEFAULT_AUTH_SESSION_TTL_DAYS, MAX_AUTH_SESSION_TTL_DAYS,
    };
    use sdkwork_cloudrouter_config::AppSessionConfig;

    /// The admin default must stay the verifier's default: a fresh installation
    /// that never opened the settings page must issue exactly the 30-day session
    /// the token verifier was built for.
    #[test]
    fn login_ttl_default_matches_the_app_session_verifier_default() {
        assert_eq!(
            AppSessionConfig::DEFAULT_SESSION_TTL_SECONDS,
            auth_session_ttl_seconds(DEFAULT_AUTH_SESSION_TTL_DAYS)
        );
    }

    /// The admin maximum must stay the verifier's maximum: a longer configured
    /// lifetime would mint credentials the verifier rejects.
    #[test]
    fn login_ttl_max_matches_the_app_session_verifier_max() {
        assert_eq!(
            AppSessionConfig::MAX_SESSION_TTL_SECONDS,
            auth_session_ttl_seconds(MAX_AUTH_SESSION_TTL_DAYS)
        );
    }
}
