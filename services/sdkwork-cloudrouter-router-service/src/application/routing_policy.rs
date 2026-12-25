//! Shared routing eligibility policies.
//!
//! Routing decisions combine several independent authorities: account
//! callability (transport, health, mock dispatch), account-group membership
//! (API scope and capability), resource entitlements, and binding matching.
//! Keeping those predicates in one module prevents the selector, the candidate
//! filter chain, sticky-route validation, and catalog projections from drifting
//! apart on the same request.

use crate::domain::{
    parse_model_catalog_identity, provider_native_model_id, ModelUpstreamRoute, RoutingCapability,
    UpstreamAccountGroupBinding, UpstreamAccountRoute, UpstreamResourceEntitlement,
};

fn has_text(value: Option<&str>) -> bool {
    value.is_some_and(|value| !value.trim().is_empty())
}

/// Baseline account-route callability: transport configuration plus health.
///
/// Mock-enabled accounts are handled separately by
/// [`account_route_is_callable_for_routing`] because their callability depends
/// on the process environment.
pub(crate) fn account_route_is_callable(route: &UpstreamAccountRoute) -> bool {
    has_text(route.base_url.as_deref())
        && (has_text(route.secret_ref.as_deref())
            || !route.auth_profile.default_headers.is_empty())
        && route.is_account_healthy()
}

/// Effective routing callability including the development/test-only mock
/// dispatch gate.
///
/// A mock-marked account is never routed outside development/test even when it
/// carries placeholder transport configuration; in development/test it needs
/// only a healthy account because the vendor host and credential are never
/// dialled.
pub(crate) fn account_route_is_callable_for_routing(
    route: &UpstreamAccountRoute,
    account_mock_enabled: bool,
) -> bool {
    if account_mock_enabled {
        return crate::application::invocation::mock_enabled_for_dispatch(true)
            && route.is_account_healthy();
    }
    account_route_is_callable(route)
}

/// Model-route callability with the same mock dispatch gate as account routes.
pub(crate) fn model_route_is_callable(
    route: &ModelUpstreamRoute,
    account_mock_enabled: bool,
) -> bool {
    if account_mock_enabled {
        return crate::application::invocation::mock_enabled_for_dispatch(true);
    }
    has_text(route.base_url.as_deref())
        && (has_text(route.secret_ref.as_deref())
            || !route.auth_profile.default_headers.is_empty())
}

/// Normalizes an API scope identifier to its comparable dot-separated form.
pub(crate) fn normalize_api_scope_value(value: &str) -> String {
    let normalized = value
        .trim()
        .trim_matches('/')
        .to_ascii_lowercase()
        .replace(['/', ':', '-'], ".");
    normalized
        .strip_prefix("api.")
        .unwrap_or(&normalized)
        .trim_matches('.')
        .to_owned()
}

/// Whether a binding API-scope expression covers one request API key.
pub(crate) fn api_scope_value_matches_key(scope: &str, key: &str) -> bool {
    let scope = normalize_api_scope_value(scope);
    let key = normalize_api_scope_value(key);
    if scope.is_empty() || key.is_empty() {
        return false;
    }
    if scope == "*" || scope == "all" || scope == key {
        return true;
    }
    key.starts_with(&format!("{scope}.")) || scope.starts_with(&format!("{key}."))
}

/// Capability vocabulary accepted by account-group binding constraints.
pub(crate) fn capability_binding_codes(capability: RoutingCapability) -> &'static [&'static str] {
    match capability {
        RoutingCapability::Chat => &["llm", "chat", "text"],
        RoutingCapability::Image => &["image"],
        RoutingCapability::Audio => &["audio", "sfx", "speech"],
        RoutingCapability::Music => &["music"],
        RoutingCapability::Video => &["video"],
        RoutingCapability::Embedding => &["llm", "embedding", "embeddings"],
        RoutingCapability::Rerank => &["llm", "rerank", "ranking"],
        RoutingCapability::Network => &["network", "http"],
    }
}

pub(crate) fn binding_api_scope_matches(api_scope: &[String], api_scope_keys: &[&str]) -> bool {
    if api_scope.is_empty() {
        return true;
    }
    if api_scope_keys.is_empty() {
        return false;
    }
    api_scope.iter().any(|scope| {
        api_scope_keys
            .iter()
            .any(|key| api_scope_value_matches_key(scope, key))
    })
}

pub(crate) fn binding_matches_api_scope(
    binding: &UpstreamAccountGroupBinding,
    api_scope_keys: &[&str],
) -> bool {
    binding_api_scope_matches(binding.api_scope.as_slice(), api_scope_keys)
}

pub(crate) fn binding_capabilities_match(
    capabilities: &[String],
    capability: RoutingCapability,
) -> bool {
    if capabilities.is_empty() {
        return true;
    }
    let expected = capability_binding_codes(capability);
    capabilities.iter().any(|value| {
        expected
            .iter()
            .any(|expected| value.trim().eq_ignore_ascii_case(expected))
    })
}

pub(crate) fn binding_matches_capability(
    binding: &UpstreamAccountGroupBinding,
    capability: RoutingCapability,
) -> bool {
    binding_capabilities_match(binding.capabilities.as_slice(), capability)
}

/// Resource-scope keys a model-routed request may match.
///
/// The wire surface names the protocol (`openai.chat_completions`), while an
/// account group binding is authorized with the vendor-native resource code
/// (`deepseek.chat_completions`). Comparing only the wire code filters every
/// non-OpenAI vendor account out before the credential gate, so a fully
/// configured account is reported as "not bound for api=..." even though its
/// credential and membership are valid. Keep the wire code first (OpenAI /
/// relay accounts) and append the vendor-native equivalent derived from the
/// catalog key's vendor segment.
pub(crate) fn model_route_api_scope_keys(api_code: &str, catalog_key: &str) -> Vec<String> {
    let mut keys = vec![api_code.to_owned()];
    let Some(identity) = parse_model_catalog_identity(catalog_key) else {
        return keys;
    };
    let Some(suffix) = vendor_native_api_scope_suffix(api_code) else {
        return keys;
    };
    let native = format!("{}.{suffix}", identity.vendor_code.to_ascii_lowercase());
    if !keys.iter().any(|key| key.eq_ignore_ascii_case(&native)) {
        keys.push(native);
    }
    keys
}

/// Vendor-native suffix for a protocol-surface API code. Codes outside the
/// standardized chat/responses/embeddings/messages surfaces have no
/// vendor-native equivalent and must not be broadened (media routes already
/// use their own vendor-native api codes and selector).
pub(crate) fn vendor_native_api_scope_suffix(api_code: &str) -> Option<&'static str> {
    let normalized = api_code.trim().to_ascii_lowercase();
    match normalized.as_str() {
        "openai.chat_completions" | "chat_completions" => Some("chat_completions"),
        "openai.responses" | "responses" => Some("responses"),
        "openai.embeddings" | "embeddings" => Some("embeddings"),
        "anthropic.messages" | "messages" => Some("anthropic_messages"),
        _ => None,
    }
}

fn non_blank(value: Option<&str>) -> bool {
    value.map(str::trim).is_some_and(|value| !value.is_empty())
}

fn provider_native_model_from_catalog_key(catalog_key: &str) -> String {
    if let Some(identity) = parse_model_catalog_identity(catalog_key) {
        let native = identity.model_id();
        if !native.trim().is_empty() {
            return native;
        }
    }
    provider_native_model_id(catalog_key)
}

/// Whether a model-routed entitlement covers the requested model and surface.
pub(crate) fn resource_entitlement_matches_model_request(
    entitlement: &UpstreamResourceEntitlement,
    catalog_key: &str,
    requested_model: &str,
    api_code: &str,
    capability: RoutingCapability,
) -> bool {
    let catalog_key = catalog_key.trim();
    let requested_model = requested_model.trim();
    let native_model = provider_native_model_from_catalog_key(catalog_key);
    let mut constrained = false;

    if let Some(value) = entitlement
        .catalog_key
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let value = value.trim();
        // A resource entitlement may name the model by its canonical catalog
        // key (`deepseek/deepseek-flash`), by the bare model id operators often
        // configure for a vendor (`deepseek-flash`), or by the wire spelling
        // the request used. Matching only the exact catalog key would reject a
        // correctly configured bare-model entitlement as soon as routing is
        // addressed by `vendor/model`; a different *qualified* vendor key must
        // still not match, so the bare-model equivalence is limited to values
        // without a vendor segment.
        let bare_value = parse_model_catalog_identity(value).is_none();
        if !value.eq_ignore_ascii_case(catalog_key)
            && !value.eq_ignore_ascii_case(requested_model)
            && !(bare_value && value.eq_ignore_ascii_case(&native_model))
        {
            return false;
        }
    }
    if let Some(value) = entitlement
        .model
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let value = value.trim();
        if !value.eq_ignore_ascii_case(requested_model)
            && !value.eq_ignore_ascii_case(catalog_key)
            && !value.eq_ignore_ascii_case(&native_model)
        {
            return false;
        }
    }
    if let Some(value) = entitlement
        .provider_native_model
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if !value.trim().eq_ignore_ascii_case(&native_model) {
            return false;
        }
    }
    if let Some(vendor_code) = entitlement
        .vendor_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let matches = parse_model_catalog_identity(catalog_key)
            .map(|identity| {
                identity
                    .vendor_code
                    .eq_ignore_ascii_case(vendor_code.trim())
            })
            .unwrap_or(false);
        if !matches {
            return false;
        }
    }
    if let Some(entitlement_api_code) = entitlement
        .api_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if normalize_api_scope_value(entitlement_api_code) != normalize_api_scope_value(api_code) {
            return false;
        }
    }
    if let Some(modality) = entitlement
        .modality_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if !capability_binding_codes(capability)
            .iter()
            .any(|expected| modality.trim().eq_ignore_ascii_case(expected))
        {
            return false;
        }
    }

    constrained
}

/// Whether a model-less API-resource entitlement covers the requested route.
pub(crate) fn resource_entitlement_matches_api_request(
    entitlement: &UpstreamResourceEntitlement,
    route_key: &str,
    api_code: &str,
    capability: RoutingCapability,
) -> bool {
    // Model-scoped constraints cannot be verified on a model-less request:
    // fail closed so an account whose entitlements only name models is never
    // picked for an api-request-metered call.
    if non_blank(entitlement.catalog_key.as_deref())
        || non_blank(entitlement.model.as_deref())
        || non_blank(entitlement.provider_native_model.as_deref())
    {
        return false;
    }
    let mut constrained = false;
    if let Some(vendor_code) = entitlement
        .vendor_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let matches = parse_model_catalog_identity(route_key)
            .map(|identity| {
                identity
                    .vendor_code
                    .eq_ignore_ascii_case(vendor_code.trim())
            })
            .unwrap_or(false);
        if !matches {
            return false;
        }
    }
    if let Some(entitlement_api_code) = entitlement
        .api_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if normalize_api_scope_value(entitlement_api_code) != normalize_api_scope_value(api_code) {
            return false;
        }
    }
    if let Some(modality) = entitlement
        .modality_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if !capability_binding_codes(capability)
            .iter()
            .any(|expected| modality.trim().eq_ignore_ascii_case(expected))
        {
            return false;
        }
    }
    constrained
}

/// Whether a group binding authorizes this model request (API scope and
/// capability constraints).
pub(crate) fn account_route_binding_matches_model_request(
    route: &UpstreamAccountRoute,
    group_id: i64,
    catalog_key: &str,
    api_code: &str,
    capability: RoutingCapability,
) -> bool {
    let keys = model_route_api_scope_keys(api_code, catalog_key);
    let key_refs: Vec<&str> = keys.iter().map(String::as_str).collect();
    route.account_group_bindings.iter().any(|binding| {
        binding.account_group_id == group_id
            && binding_matches_api_scope(binding, &key_refs)
            && binding_matches_capability(binding, capability)
    })
}

/// Whether a group binding authorizes this API-resource request.
pub(crate) fn account_route_binding_matches_api_request(
    route: &UpstreamAccountRoute,
    group_id: i64,
    api_code: &str,
    capability: RoutingCapability,
) -> bool {
    let keys = [api_code];
    route.account_group_bindings.iter().any(|binding| {
        binding.account_group_id == group_id
            && binding_matches_api_scope(binding, &keys)
            && binding_matches_capability(binding, capability)
    })
}

/// Whether the account route's resource entitlements cover a model request.
pub(crate) fn account_route_allows_model_entitlements(
    route: &UpstreamAccountRoute,
    group_id: i64,
    catalog_key: &str,
    requested_model: &str,
    api_code: &str,
    capability: RoutingCapability,
) -> bool {
    let Some(binding) = route
        .account_group_bindings
        .iter()
        .find(|binding| binding.account_group_id == group_id)
    else {
        return false;
    };
    match binding.resource_entitlements.as_deref() {
        None => true,
        Some(resource_entitlements) => resource_entitlements.iter().any(|entitlement| {
            resource_entitlement_matches_model_request(
                entitlement,
                catalog_key,
                requested_model,
                api_code,
                capability,
            )
        }),
    }
}

/// Whether the account route's resource entitlements cover an API-resource
/// request.
pub(crate) fn account_route_allows_api_entitlements(
    route: &UpstreamAccountRoute,
    group_id: i64,
    route_key: &str,
    api_code: &str,
    capability: RoutingCapability,
) -> bool {
    let Some(binding) = route
        .account_group_bindings
        .iter()
        .find(|binding| binding.account_group_id == group_id)
    else {
        return false;
    };
    match binding.resource_entitlements.as_deref() {
        None => true,
        Some(resource_entitlements) => resource_entitlements
            .iter()
            .any(|entitlement| {
                resource_entitlement_matches_api_request(
                    entitlement,
                    route_key,
                    api_code,
                    capability,
                )
            }),
    }
}
