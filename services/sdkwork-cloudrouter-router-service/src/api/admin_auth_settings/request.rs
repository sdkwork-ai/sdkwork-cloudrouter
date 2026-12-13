use serde::Deserialize;

/// PATCH body for the admin authentication settings snapshot.
///
/// Every field is optional: the handler merges the supplied fields into the
/// stored snapshot, which lets the console save one tab without resending (and
/// risking stale values for) every other section.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthSettingsUpdateRequest {
    pub(super) left_rail_mode: Option<String>,
    pub(super) login_methods: Option<Vec<String>>,
    pub(super) oauth_login_enabled: Option<bool>,
    pub(super) oauth_providers: Option<Vec<String>>,
    pub(super) oauth_region: Option<String>,
    pub(super) qr_login_enabled: Option<bool>,
    pub(super) qr_login_type: Option<String>,
    /// Login credential (`auth token`) lifetime in days.
    pub(super) session_ttl_days: Option<u32>,
    pub(super) recovery_methods: Option<Vec<String>>,
    pub(super) register_methods: Option<Vec<String>>,
    pub(super) verification_policy: Option<AdminAuthVerificationPolicyUpdateRequest>,
    pub(super) invite_code_policy: Option<AdminAuthInviteCodePolicyUpdateRequest>,
    pub(super) account_scope_policy: Option<AdminAuthAccountScopePolicyUpdateRequest>,
    pub(super) wechat: Option<AdminAuthWechatUpdateRequest>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthInviteCodePolicyUpdateRequest {
    pub(super) register_required: Option<bool>,
    pub(super) login_required: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthAccountScopePolicyUpdateRequest {
    pub(super) personal_login_enabled: Option<bool>,
    pub(super) enterprise_login_enabled: Option<bool>,
    pub(super) personal_registration_enabled: Option<bool>,
    pub(super) enterprise_registration_enabled: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthVerificationPolicyUpdateRequest {
    pub(super) email_code_login_enabled: Option<bool>,
    pub(super) email_registration_verification_required: Option<bool>,
    pub(super) phone_code_login_enabled: Option<bool>,
    pub(super) phone_registration_verification_required: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthWechatUpdateRequest {
    /// Portal origin the auth service composes the QR login URL from.
    pub(super) web_login_origin: Option<String>,
    /// `Some(None)` clears the association, `None` leaves it untouched.
    #[serde(default, deserialize_with = "deserialize_association_patch")]
    pub(super) official_account: Option<Option<AdminAuthWechatOfficialAccountRequest>>,
    /// `Some(None)` clears the association, `None` leaves it untouched.
    #[serde(default, deserialize_with = "deserialize_association_patch")]
    pub(super) mini_program: Option<Option<AdminAuthWechatMiniProgramRequest>>,
}

/// Distinguishes an omitted association field from an explicit `null`.
///
/// The settings update is a PATCH: an omitted `officialAccount` keeps the stored
/// association, while `"officialAccount": null` removes it. Serde's plain
/// `Option<Option<T>>` collapses both cases into `None`, so the outer level is
/// rebuilt here.
fn deserialize_association_patch<'de, D, T>(
    deserializer: D,
) -> Result<Option<Option<T>>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthWechatOfficialAccountRequest {
    pub(super) account_id: String,
    pub(super) display_name: Option<String>,
    pub(super) app_id: Option<String>,
    pub(super) original_id: Option<String>,
    pub(super) scene: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AdminAuthWechatMiniProgramRequest {
    pub(super) account_id: String,
    pub(super) display_name: Option<String>,
    pub(super) app_id: Option<String>,
    pub(super) path: Option<String>,
    pub(super) env: Option<String>,
}
