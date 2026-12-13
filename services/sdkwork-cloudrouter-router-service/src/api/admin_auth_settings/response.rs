use serde::Serialize;

use crate::ports::AdminAuthSettings;

/// Read model returned by both the GET and PATCH endpoints.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthSettingsResponse {
    left_rail_mode: String,
    login_methods: Vec<String>,
    oauth_login_enabled: bool,
    oauth_providers: Vec<String>,
    oauth_region: String,
    qr_login_enabled: bool,
    qr_login_type: String,
    session_ttl_days: u32,
    /// Verifier-bounded maximum the login issuer may sign for this deployment.
    session_ttl_days_max: u32,
    recovery_methods: Vec<String>,
    register_methods: Vec<String>,
    verification_policy: AdminAuthVerificationPolicyResponse,
    invite_code_policy: AdminAuthInviteCodePolicyResponse,
    account_scope_policy: AdminAuthAccountScopePolicyResponse,
    wechat: AdminAuthWechatResponse,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthInviteCodePolicyResponse {
    register_required: bool,
    login_required: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthAccountScopePolicyResponse {
    personal_login_enabled: bool,
    enterprise_login_enabled: bool,
    personal_registration_enabled: bool,
    enterprise_registration_enabled: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthVerificationPolicyResponse {
    email_code_login_enabled: bool,
    email_registration_verification_required: bool,
    phone_code_login_enabled: bool,
    phone_registration_verification_required: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatResponse {
    web_login_origin: String,
    official_account: Option<AdminAuthWechatOfficialAccountResponse>,
    mini_program: Option<AdminAuthWechatMiniProgramResponse>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatOfficialAccountResponse {
    account_id: String,
    display_name: String,
    app_id: String,
    original_id: String,
    scene: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminAuthWechatMiniProgramResponse {
    account_id: String,
    display_name: String,
    app_id: String,
    path: String,
    env: String,
}

pub(super) fn to_response(
    settings: AdminAuthSettings,
    max_session_ttl_days: u32,
) -> AdminAuthSettingsResponse {
    AdminAuthSettingsResponse {
        left_rail_mode: settings.left_rail_mode,
        login_methods: settings.login_methods,
        oauth_login_enabled: settings.oauth_login_enabled,
        oauth_providers: settings.oauth_providers,
        oauth_region: settings.oauth_region,
        qr_login_enabled: settings.qr_login_enabled,
        qr_login_type: settings.qr_login_type,
        session_ttl_days: settings.session_ttl_days,
        session_ttl_days_max: max_session_ttl_days,
        recovery_methods: settings.recovery_methods,
        register_methods: settings.register_methods,
        verification_policy: AdminAuthVerificationPolicyResponse {
            email_code_login_enabled: settings.verification_policy.email_code_login_enabled,
            email_registration_verification_required: settings
                .verification_policy
                .email_registration_verification_required,
            phone_code_login_enabled: settings.verification_policy.phone_code_login_enabled,
            phone_registration_verification_required: settings
                .verification_policy
                .phone_registration_verification_required,
        },
        invite_code_policy: AdminAuthInviteCodePolicyResponse {
            register_required: settings.invite_code_policy.register_required,
            login_required: settings.invite_code_policy.login_required,
        },
        account_scope_policy: AdminAuthAccountScopePolicyResponse {
            personal_login_enabled: settings.account_scope_policy.personal_login_enabled,
            enterprise_login_enabled: settings.account_scope_policy.enterprise_login_enabled,
            personal_registration_enabled: settings
                .account_scope_policy
                .personal_registration_enabled,
            enterprise_registration_enabled: settings
                .account_scope_policy
                .enterprise_registration_enabled,
        },
        wechat: to_wechat_response(settings.wechat),
    }
}

fn to_wechat_response(settings: crate::ports::AdminAuthWechatSettings) -> AdminAuthWechatResponse {
    AdminAuthWechatResponse {
        web_login_origin: settings.web_login_origin,
        official_account: settings.official_account.map(|item| {
            AdminAuthWechatOfficialAccountResponse {
                account_id: item.account_id,
                display_name: item.display_name,
                app_id: item.app_id,
                original_id: item.original_id,
                scene: item.scene,
            }
        }),
        mini_program: settings
            .mini_program
            .map(|item| AdminAuthWechatMiniProgramResponse {
                account_id: item.account_id,
                display_name: item.display_name,
                app_id: item.app_id,
                path: item.path,
                env: item.env,
            }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ports::{AdminAuthSettings, MAX_AUTH_SESSION_TTL_DAYS};

    #[test]
    fn response_carries_configured_login_ttl() {
        let settings = AdminAuthSettings {
            session_ttl_days: 7,
            ..AdminAuthSettings::default()
        };

        let response = to_response(settings, MAX_AUTH_SESSION_TTL_DAYS);
        assert_eq!(7, response.session_ttl_days);
        assert_eq!(MAX_AUTH_SESSION_TTL_DAYS, response.session_ttl_days_max);
    }
}
