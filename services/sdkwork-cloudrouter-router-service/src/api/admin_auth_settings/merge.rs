use crate::ports::{
    AdminAuthAccountScopePolicy, AdminAuthInviteCodePolicy, AdminAuthSettings,
    AdminAuthVerificationPolicy, AdminAuthWechatMiniProgram, AdminAuthWechatOfficialAccount,
    AdminAuthWechatSettings, MIN_AUTH_SESSION_TTL_DAYS,
};

use super::request::{
    AdminAuthAccountScopePolicyUpdateRequest, AdminAuthInviteCodePolicyUpdateRequest,
    AdminAuthSettingsUpdateRequest, AdminAuthVerificationPolicyUpdateRequest,
    AdminAuthWechatMiniProgramRequest, AdminAuthWechatOfficialAccountRequest,
    AdminAuthWechatUpdateRequest,
};

/// Merges a partial PATCH body into the stored snapshot and validates the
/// result as a whole.
///
/// Validation runs on the merged state, not on the request alone: a tab-scoped
/// save may omit the field that makes the combined policy legal (for example,
/// enabling a WeChat QR channel without resending its association).
pub(super) fn merge_update_request(
    max_session_ttl_days: u32,
    mut current: AdminAuthSettings,
    request: AdminAuthSettingsUpdateRequest,
) -> Result<AdminAuthSettings, String> {
    if let Some(value) = request.left_rail_mode {
        current.left_rail_mode = normalize_enum(
            &value,
            "leftRailMode",
            &["auto", "highlights-only", "qr-only"],
        )?;
    }
    if let Some(value) = request.login_methods {
        current.login_methods = normalize_enum_array(
            value,
            "loginMethods",
            &["password", "emailCode", "phoneCode", "sessionBridge"],
            8,
            false,
        )?;
    }
    if let Some(value) = request.oauth_login_enabled {
        current.oauth_login_enabled = value;
    }
    if let Some(value) = request.oauth_providers {
        current.oauth_providers = normalize_oauth_providers(value)?;
    }
    if let Some(value) = request.oauth_region {
        current.oauth_region = normalize_enum(&value, "oauthRegion", &["mainland", "overseas"])?;
    }
    if let Some(value) = request.qr_login_enabled {
        current.qr_login_enabled = value;
    }
    if let Some(value) = request.qr_login_type {
        current.qr_login_type = normalize_qr_login_type(&value)?;
    }
    if let Some(value) = request.session_ttl_days {
        current.session_ttl_days = normalize_session_ttl_days(value, max_session_ttl_days)?;
    }
    if let Some(value) = request.recovery_methods {
        current.recovery_methods =
            normalize_enum_array(value, "recoveryMethods", &["email", "phone"], 4, true)?;
    }
    if let Some(value) = request.register_methods {
        current.register_methods = normalize_enum_array(
            value,
            "registerMethods",
            &["username", "email", "phone"],
            4,
            true,
        )?;
    }
    if let Some(value) = request.verification_policy {
        current.verification_policy = merge_verification_policy(current.verification_policy, value);
    }
    if let Some(value) = request.invite_code_policy {
        current.invite_code_policy = merge_invite_code_policy(current.invite_code_policy, value);
    }
    if let Some(value) = request.account_scope_policy {
        current.account_scope_policy =
            merge_account_scope_policy(current.account_scope_policy, value);
    }
    if let Some(value) = request.wechat {
        current.wechat = merge_wechat_settings(current.wechat, value)?;
    }
    // Validate the channel/association pair on the merged state before the
    // snapshot self-heals: an operator who selects a WeChat channel without
    // associating an account gets a precise error instead of a silent fallback
    // to the URL channel.
    validate_qr_login_channel_association(&current)?;
    // A policy that disables every account type would make the login page
    // unreachable. Reject it precisely instead of silently re-enabling the
    // personal channel behind the operator's back.
    if !current.account_scope_policy.any_login_enabled() {
        return Err(
            "accountScopePolicy must enable at least one of personal login or enterprise login"
                .to_owned(),
        );
    }
    Ok(current.normalized())
}

fn merge_verification_policy(
    mut current: AdminAuthVerificationPolicy,
    request: AdminAuthVerificationPolicyUpdateRequest,
) -> AdminAuthVerificationPolicy {
    if let Some(value) = request.email_code_login_enabled {
        current.email_code_login_enabled = value;
    }
    if let Some(value) = request.email_registration_verification_required {
        current.email_registration_verification_required = value;
    }
    if let Some(value) = request.phone_code_login_enabled {
        current.phone_code_login_enabled = value;
    }
    if let Some(value) = request.phone_registration_verification_required {
        current.phone_registration_verification_required = value;
    }
    current
}

fn merge_invite_code_policy(
    mut current: AdminAuthInviteCodePolicy,
    request: AdminAuthInviteCodePolicyUpdateRequest,
) -> AdminAuthInviteCodePolicy {
    if let Some(value) = request.register_required {
        current.register_required = value;
    }
    if let Some(value) = request.login_required {
        current.login_required = value;
    }
    current
}

fn merge_account_scope_policy(
    mut current: AdminAuthAccountScopePolicy,
    request: AdminAuthAccountScopePolicyUpdateRequest,
) -> AdminAuthAccountScopePolicy {
    if let Some(value) = request.personal_login_enabled {
        current.personal_login_enabled = value;
    }
    if let Some(value) = request.enterprise_login_enabled {
        current.enterprise_login_enabled = value;
    }
    if let Some(value) = request.personal_registration_enabled {
        current.personal_registration_enabled = value;
    }
    if let Some(value) = request.enterprise_registration_enabled {
        current.enterprise_registration_enabled = value;
    }
    current
}

fn normalize_enum(value: &str, field_name: &str, allowed: &[&str]) -> Result<String, String> {
    let value = value.trim();
    if allowed.contains(&value) {
        Ok(value.to_owned())
    } else {
        Err(format!(
            "{field_name} must be one of {}",
            allowed.join(", ")
        ))
    }
}

fn normalize_enum_array(
    values: Vec<String>,
    field_name: &str,
    allowed: &[&str],
    max_items: usize,
    allow_empty: bool,
) -> Result<Vec<String>, String> {
    if values.is_empty() {
        return if allow_empty {
            Ok(Vec::new())
        } else {
            Err(format!("{field_name} must include at least one item"))
        };
    }
    if values.len() > max_items {
        return Err(format!(
            "{field_name} must include at most {max_items} items"
        ));
    }
    let mut normalized = Vec::new();
    for value in values {
        let value = normalize_enum(&value, field_name, allowed)?;
        if !normalized.contains(&value) {
            normalized.push(value);
        }
    }
    if normalized.is_empty() && !allow_empty {
        return Err(format!("{field_name} must include at least one valid item"));
    }
    Ok(normalized)
}

fn normalize_oauth_providers(values: Vec<String>) -> Result<Vec<String>, String> {
    if values.len() > 16 {
        return Err("oauthProviders must include at most 16 items".to_owned());
    }
    let mut normalized = Vec::new();
    for value in values {
        let value = value.trim();
        if value.is_empty() {
            continue;
        }
        if value.chars().count() > 64
            || !value
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-')
        {
            return Err(
                "oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen"
                    .to_owned(),
            );
        }
        let value = value.to_owned();
        if !normalized.contains(&value) {
            normalized.push(value);
        }
    }
    Ok(normalized)
}

fn normalize_qr_login_type(value: &str) -> Result<String, String> {
    match value.trim() {
        "web" | "sdkwork_app" | "sdkwork-app" | "mobile_app" => Ok("web".to_owned()),
        "official" | "wechat_official_account" | "official_account" | "wechat-official" => {
            Ok("official".to_owned())
        }
        "mini" | "wechat_mini_program" | "miniapp" | "wechat-mini-program" => Ok("mini".to_owned()),
        _ => Err("qrLoginType must be one of web, official, mini".to_owned()),
    }
}

fn normalize_session_ttl_days(value: u32, max_session_ttl_days: u32) -> Result<u32, String> {
    if !(MIN_AUTH_SESSION_TTL_DAYS..=max_session_ttl_days).contains(&value) {
        return Err(format!(
            "sessionTtlDays must be between {MIN_AUTH_SESSION_TTL_DAYS} and {max_session_ttl_days}"
        ));
    }
    Ok(value)
}

/// A WeChat QR channel must resolve to an associated OAuth account.
///
/// The URL channel always resolves, and a disabled QR surface may keep a
/// half-configured channel while the operator switches it off first.
fn validate_qr_login_channel_association(settings: &AdminAuthSettings) -> Result<(), String> {
    if !settings.qr_login_enabled {
        return Ok(());
    }
    match settings.qr_login_type.as_str() {
        "official" if settings.wechat.official_account.is_none() => Err(
            "wechat.officialAccount is required when official QR login is enabled".to_owned(),
        ),
        "mini" if settings.wechat.mini_program.is_none() => Err(
            "wechat.miniProgram is required when mini QR login is enabled".to_owned(),
        ),
        _ => Ok(()),
    }
}

fn merge_wechat_settings(
    mut current: AdminAuthWechatSettings,
    request: AdminAuthWechatUpdateRequest,
) -> Result<AdminAuthWechatSettings, String> {
    if let Some(value) = request.web_login_origin {
        current.web_login_origin =
            normalize_optional_http_origin("wechat.webLoginOrigin", Some(&value))?;
    }
    if let Some(account) = request.official_account {
        current.official_account = account.map(normalize_official_account).transpose()?;
    }
    if let Some(mini) = request.mini_program {
        current.mini_program = mini.map(normalize_mini_program).transpose()?;
    }
    Ok(current)
}

fn normalize_official_account(
    value: AdminAuthWechatOfficialAccountRequest,
) -> Result<AdminAuthWechatOfficialAccount, String> {
    let account_id = normalize_account_id("wechat.officialAccount.accountId", &value.account_id)?;
    let app_id = normalize_optional_identifier(
        "wechat.officialAccount.appId",
        value.app_id.as_deref(),
        64,
    )?;
    // The association is a reference: the label is a display snapshot, so a
    // caller that omits it still stores the AppID (or the account id) rather
    // than an unbrowsable row.
    let display_name = match trimmed_optional(value.display_name.as_deref()) {
        Some(name) => normalize_required_text("wechat.officialAccount.displayName", name, 64)?,
        None if !app_id.is_empty() => app_id.clone(),
        None => account_id.clone(),
    };
    Ok(AdminAuthWechatOfficialAccount {
        account_id,
        display_name,
        app_id,
        original_id: normalize_optional_identifier(
            "wechat.officialAccount.originalId",
            value.original_id.as_deref(),
            64,
        )?,
        scene: normalize_optional_identifier(
            "wechat.officialAccount.scene",
            value.scene.as_deref(),
            64,
        )?,
    })
}

fn normalize_mini_program(
    value: AdminAuthWechatMiniProgramRequest,
) -> Result<AdminAuthWechatMiniProgram, String> {
    let account_id = normalize_account_id("wechat.miniProgram.accountId", &value.account_id)?;
    let app_id = normalize_optional_identifier(
        "wechat.miniProgram.appId",
        value.app_id.as_deref(),
        64,
    )?;
    let display_name = match trimmed_optional(value.display_name.as_deref()) {
        Some(name) => normalize_required_text("wechat.miniProgram.displayName", name, 64)?,
        None if !app_id.is_empty() => app_id.clone(),
        None => account_id.clone(),
    };
    Ok(AdminAuthWechatMiniProgram {
        account_id,
        display_name,
        app_id,
        path: normalize_mini_program_path(
            "wechat.miniProgram.path",
            trimmed_optional(value.path.as_deref()).unwrap_or("pages/login/index"),
        )?,
        env: normalize_enum(
            value.env.as_deref().unwrap_or("release"),
            "wechat.miniProgram.env",
            &["release", "trial", "develop"],
        )?,
    })
}

/// The IAM resource-account id is an int64 rendered as a decimal string.
fn normalize_account_id(field_name: &str, value: &str) -> Result<String, String> {
    let value = value.trim();
    if value.is_empty()
        || value.len() > 20
        || !value.bytes().all(|byte| byte.is_ascii_digit())
    {
        return Err(format!(
            "{field_name} must be a decimal OAuth resource account id"
        ));
    }
    Ok(value.to_owned())
}

fn trimmed_optional(value: Option<&str>) -> Option<&str> {
    value.map(str::trim).filter(|value| !value.is_empty())
}

fn normalize_required_text(
    field_name: &str,
    value: &str,
    max_len: usize,
) -> Result<String, String> {
    let value = value.trim();
    if value.is_empty() {
        return Err(format!("{field_name} must not be empty"));
    }
    if value.chars().count() > max_len {
        return Err(format!("{field_name} must be at most {max_len} characters"));
    }
    Ok(value.to_owned())
}

fn normalize_identifier(field_name: &str, value: &str, max_len: usize) -> Result<String, String> {
    let value = normalize_required_text(field_name, value, max_len)?;
    if !value
        .bytes()
        .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-')
    {
        return Err(format!(
            "{field_name} must use letters, digits, underscore, or hyphen"
        ));
    }
    Ok(value)
}

fn normalize_optional_identifier(
    field_name: &str,
    value: Option<&str>,
    max_len: usize,
) -> Result<String, String> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(String::new());
    };
    normalize_identifier(field_name, value, max_len)
}

/// An http(s) origin is scheme plus authority only: the login path and query
/// are composed by the auth service, so a caller that submits a full URL or an
/// origin with a path is rejected instead of being silently truncated.
fn normalize_optional_http_origin(
    field_name: &str,
    value: Option<&str>,
) -> Result<String, String> {
    let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(String::new());
    };
    let value = value.trim_end_matches('/');
    if value.chars().count() > 255 {
        return Err(format!("{field_name} must be at most 255 characters"));
    }
    if !value.bytes().all(|byte| (0x21..=0x7e).contains(&byte)) {
        return Err(format!(
            "{field_name} must contain only visible ASCII characters"
        ));
    }
    let authority = value
        .strip_prefix("https://")
        .or_else(|| value.strip_prefix("http://"));
    let Some(authority) = authority else {
        return Err(format!("{field_name} must start with https:// or http://"));
    };
    if authority.is_empty()
        || authority.contains('/')
        || authority.contains('?')
        || authority.contains('#')
        || authority.contains('@')
    {
        return Err(format!(
            "{field_name} must be an http(s) origin without a path, query, or fragment"
        ));
    }
    Ok(value.to_owned())
}

fn normalize_mini_program_path(field_name: &str, value: &str) -> Result<String, String> {
    let value = normalize_required_text(field_name, value, 128)?;
    if value.starts_with('/') {
        return Err(format!("{field_name} must not start with /"));
    }
    if value.contains('?') || value.contains('#') {
        return Err(format!("{field_name} must not include query or fragment"));
    }
    if !value.bytes().all(|byte| {
        byte.is_ascii_alphanumeric()
            || matches!(
                byte,
                b'_' | b'-' | b'.' | b'/' | b'!' | b'~' | b'*' | b'\'' | b'(' | b')'
            )
    }) {
        return Err(format!("{field_name} contains unsupported characters"));
    }
    Ok(value)
}
