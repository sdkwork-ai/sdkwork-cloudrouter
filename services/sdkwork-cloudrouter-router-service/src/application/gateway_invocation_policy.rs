use std::sync::Arc;

use sdkwork_utils_rust::is_blank;

use crate::application::{
    AuthenticatedApiKeyContext, GatewayInvocationRateLimiter, GatewayRateLimitSpec,
};
use crate::domain::{DecimalValue, GatewayRiskRule, RoutingCapability};
use crate::ports::PricingCatalog;

const RULE_TYPE_DENY: i32 = 2;
const RULE_TYPE_LIMIT: i32 = 3;

const SCOPE_TYPE_ORGANIZATION: i32 = 2;
const SCOPE_TYPE_API_KEY: i32 = 4;

const TARGET_TYPE_IP: i32 = 1;
const TARGET_TYPE_CIDR: i32 = 2;

const MATCH_MODE_EXACT: i32 = 1;
const MATCH_MODE_CIDR: i32 = 3;

/// Default per-credential invocation limits applied when neither a quota
/// policy nor a risk rule configured any rate limit. Without this floor a
/// default deployment lets any valid credential (including login auth-token
/// sessions, which cannot carry key-scoped quota policies) drive unbounded
/// request rates into the invocation plane. Operators override per key
/// through quota policies/risk rules, or fleet-wide through the env keys.
pub const DEFAULT_GATEWAY_INVOCATION_RATE_LIMIT_RPS: i64 = 20;
pub const DEFAULT_GATEWAY_INVOCATION_RATE_LIMIT_PER_DAY: i64 = 200_000;
pub const DEFAULT_GATEWAY_INVOCATION_RATE_LIMIT_BURST: i64 = 40;
pub const GATEWAY_DEFAULT_RATE_LIMIT_RPS_ENV: &str =
    "SDKWORK_CLOUDROUTER_GATEWAY_DEFAULT_RATE_LIMIT_RPS";
pub const GATEWAY_DEFAULT_RATE_LIMIT_PER_DAY_ENV: &str =
    "SDKWORK_CLOUDROUTER_GATEWAY_DEFAULT_RATE_LIMIT_PER_DAY";

fn positive_env_i64(key: &str) -> Option<i64> {
    std::env::var(key)
        .ok()
        .and_then(|value| value.trim().parse::<i64>().ok())
        .filter(|value| *value > 0)
}

/// Applies the conservative floor only when nothing was configured at all, so
/// an operator-supplied per-day-only or per-second-only policy keeps exactly
/// the dimension they set.
fn apply_default_rate_limit_floor(target: &mut GatewayRateLimitSpec) {
    if target.requests_per_second.is_some() || target.requests_per_day.is_some() {
        return;
    }
    target.requests_per_second = Some(
        positive_env_i64(GATEWAY_DEFAULT_RATE_LIMIT_RPS_ENV)
            .unwrap_or(DEFAULT_GATEWAY_INVOCATION_RATE_LIMIT_RPS),
    );
    target.requests_per_day = Some(
        positive_env_i64(GATEWAY_DEFAULT_RATE_LIMIT_PER_DAY_ENV)
            .unwrap_or(DEFAULT_GATEWAY_INVOCATION_RATE_LIMIT_PER_DAY),
    );
    if target.burst_limit.is_none() {
        target.burst_limit = Some(DEFAULT_GATEWAY_INVOCATION_RATE_LIMIT_BURST);
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GatewayInvocationPolicyViolation {
    Forbidden(String),
    RateLimited {
        message: String,
        retry_after_secs: u64,
    },
}

#[derive(Debug)]
pub struct GatewayInvocationPolicyGuard {
    rate_limiter: Arc<GatewayInvocationRateLimiter>,
}

impl GatewayInvocationPolicyGuard {
    pub fn new(rate_limiter: Arc<GatewayInvocationRateLimiter>) -> Self {
        Self { rate_limiter }
    }

    pub async fn enforce<C: PricingCatalog>(
        &self,
        catalog: &C,
        auth: &AuthenticatedApiKeyContext,
        capability: RoutingCapability,
        client_ip: Option<&str>,
    ) -> Result<(), GatewayInvocationPolicyViolation> {
        // The auth-token channel (agents turn executor) carries
        // `api_key_id == 0` by design: identity and authorization were already
        // established by the IAM session, so no gateway API key exists to
        // fetch. Key-scoped policies (access/quota/risk) only apply to
        // requests that actually presented a gateway API key; a positive
        // `api_key_id` that is missing from the catalog is still rejected
        // (the key was deleted or disabled after authentication).
        let api_key = if auth.api_key_id > 0 {
            Some(catalog.find_api_key(auth.api_key_id).ok_or_else(|| {
                GatewayInvocationPolicyViolation::Forbidden("api key is not available".to_owned())
            })?)
        } else {
            None
        };

        if let Some(policy_id) = api_key.as_ref().and_then(|key| key.policy_id) {
            if let Some(policy) = catalog.find_access_policy(policy_id) {
                if !policy.ip_allowlist.is_empty()
                    && !client_ip_allowed_by_allowlist(client_ip, &policy.ip_allowlist)
                {
                    return Err(GatewayInvocationPolicyViolation::Forbidden(
                        "client IP is not allowed by gateway access policy".to_owned(),
                    ));
                }
                // Per-key modality restriction. `allowed_capabilities` is the
                // vocabulary the console writes when an operator restricts a
                // key to a subset of modalities; an empty list is the
                // unrestricted default. The request is rejected before the body
                // is read and before any route is planned, so a restricted key
                // cannot reach a capability it is not scoped for.
                if !capability_allowed_by_policy(&policy.allowed_capabilities, capability) {
                    return Err(GatewayInvocationPolicyViolation::Forbidden(
                        "api key is not allowed to invoke this capability".to_owned(),
                    ));
                }
            }
        }

        let mut rate_spec = GatewayRateLimitSpec {
            requests_per_second: None,
            requests_per_minute: None,
            requests_per_day: None,
            burst_limit: None,
        };
        if let Some(policy_id) = api_key.as_ref().and_then(|key| key.quota_policy_id) {
            if let Some(policy) = catalog.find_quota_policy(policy_id) {
                merge_rate_limit_spec(&mut rate_spec, &policy);
            }
        }

        let mut risk_rules = catalog.list_gateway_risk_rules();
        risk_rules.sort_by_key(|rule| (rule.priority, rule.id));
        for rule in risk_rules {
            if !rule_applies_to_invocation(&rule, auth) {
                continue;
            }
            if rule_matches_client_ip(client_ip, &rule) {
                if rule.rule_type == RULE_TYPE_DENY {
                    return Err(GatewayInvocationPolicyViolation::Forbidden(
                        "client IP is blocked by gateway risk rule".to_owned(),
                    ));
                }
                if rule.rule_type == RULE_TYPE_LIMIT {
                    merge_rate_limit_spec_from_rule(&mut rate_spec, &rule);
                }
            }
        }

        apply_default_rate_limit_floor(&mut rate_spec);
        if rate_spec.requests_per_second.is_some() || rate_spec.requests_per_day.is_some() {
            // The auth-token channel has no gateway key, so scope its floor to
            // the resolved (tenant, organization, user) identity instead of
            // `api-key:0` or a tenant-only bucket: different organizations of
            // the same user must not share a rate-limit bucket.
            let scope_key = invocation_rate_limit_scope_key(auth);
            self.rate_limiter
                .check_and_record(&scope_key, &rate_spec)
                .await
                .map_err(
                    |retry_after_secs| GatewayInvocationPolicyViolation::RateLimited {
                        message: "gateway invocation rate limit exceeded".to_owned(),
                        retry_after_secs,
                    },
                )?;
        }

        Ok(())
    }
}

fn invocation_rate_limit_scope_key(auth: &AuthenticatedApiKeyContext) -> String {
    if auth.api_key_id > 0 {
        format!(
            "api-key:{}:{}:{}",
            auth.tenant_id, auth.organization_id, auth.api_key_id
        )
    } else {
        format!(
            "auth-token:{}:{}:{}",
            auth.tenant_id, auth.organization_id, auth.user_id
        )
    }
}

fn merge_rate_limit_spec(target: &mut GatewayRateLimitSpec, policy: &crate::domain::QuotaPolicy) {
    if target.requests_per_second.is_none() {
        target.requests_per_second = policy.requests_per_second;
    }
    if target.requests_per_day.is_none() {
        target.requests_per_day = policy.requests_per_day;
    }
    if target.burst_limit.is_none() {
        target.burst_limit = decimal_to_i64(policy.burst_limit.as_ref());
    }
}

fn merge_rate_limit_spec_from_rule(target: &mut GatewayRateLimitSpec, rule: &GatewayRiskRule) {
    if target.requests_per_second.is_none() {
        target.requests_per_second = rule.requests_per_second;
    }
    // A per-minute rule keeps its own minute window. Folding it into the
    // per-day field applied the operator's minute allowance once per DAY,
    // shrinking it by 1440x and throttling callers the rule never intended to
    // throttle.
    if target.requests_per_minute.is_none() {
        target.requests_per_minute = rule.requests_per_minute;
    }
    if target.requests_per_day.is_none() {
        target.requests_per_day = rule.requests_per_day;
    }
    if target.burst_limit.is_none() {
        target.burst_limit = decimal_to_i64(rule.burst_limit.as_ref());
    }
}

fn decimal_to_i64(value: Option<&DecimalValue>) -> Option<i64> {
    value.and_then(|value| value.to_fixed_string(0).parse::<i64>().ok())
}

fn rule_applies_to_invocation(rule: &GatewayRiskRule, auth: &AuthenticatedApiKeyContext) -> bool {
    if rule.tenant_id > 0 && rule.tenant_id != auth.tenant_id {
        return false;
    }
    if rule.organization_id > 0 && rule.organization_id != auth.organization_id {
        return false;
    }
    match (rule.scope_type, rule.scope_id) {
        (None, _) | (Some(0), _) => true,
        (Some(SCOPE_TYPE_API_KEY), Some(scope_id)) => scope_id == auth.api_key_id,
        (Some(SCOPE_TYPE_ORGANIZATION), Some(scope_id)) => scope_id == auth.organization_id,
        (Some(_), Some(0)) => true,
        (Some(_), None) => true,
        _ => false,
    }
}

fn rule_matches_client_ip(client_ip: Option<&str>, rule: &GatewayRiskRule) -> bool {
    let Some(client_ip) = client_ip.filter(|value| !is_blank(Some(value))) else {
        return false;
    };
    let target = rule.target_value.trim();
    if is_blank(Some(target)) {
        return false;
    }
    if rule.target_type == TARGET_TYPE_CIDR || target.contains('/') {
        return ip_matches_entry(client_ip, target, MATCH_MODE_CIDR);
    }
    match rule.target_type {
        TARGET_TYPE_IP => ip_matches_entry(client_ip, target, MATCH_MODE_EXACT),
        _ => ip_matches_entry(client_ip, target, rule.match_mode),
    }
}

pub fn client_ip_allowed_by_allowlist(client_ip: Option<&str>, allowlist: &[String]) -> bool {
    if allowlist.is_empty() {
        return true;
    }
    let Some(client_ip) = client_ip.filter(|value| !is_blank(Some(value))) else {
        return false;
    };
    allowlist
        .iter()
        .any(|entry| ip_matches_entry(client_ip, entry, MATCH_MODE_EXACT))
}

/// Whether an access policy's modality restriction admits this capability.
///
/// `allowed_capabilities` is stored in the API-key modality vocabulary the
/// console exposes (`text` / `image` / `video` / `audio` / `music`). An empty
/// list is the unrestricted default and admits every capability.
pub(crate) fn capability_allowed_by_policy(
    allowed_capabilities: &[String],
    capability: RoutingCapability,
) -> bool {
    if allowed_capabilities.is_empty() {
        return true;
    }
    let Some(required) = required_modality(capability) else {
        // A capability with no media modality of its own must not slip past a
        // restricted key just because there is nothing to compare against.
        return false;
    };
    allowed_capabilities
        .iter()
        .any(|allowed| allowed.trim().eq_ignore_ascii_case(required))
}

/// The key modality a routing capability is routed, priced and billed under.
fn required_modality(capability: RoutingCapability) -> Option<&'static str> {
    match capability {
        RoutingCapability::Chat | RoutingCapability::Embedding | RoutingCapability::Rerank => {
            Some("text")
        }
        RoutingCapability::Image => Some("image"),
        RoutingCapability::Video => Some("video"),
        RoutingCapability::Audio => Some("audio"),
        RoutingCapability::Music => Some("music"),
        // `Network` routes carry no media modality; a key restricted to a
        // modality list is not implicitly entitled to them.
        RoutingCapability::Network => None,
    }
}

fn ip_matches_entry(client_ip: &str, entry: &str, match_mode: i32) -> bool {
    let entry = entry.trim();
    if is_blank(Some(entry)) {
        return false;
    }
    if entry.contains('/') || match_mode == MATCH_MODE_CIDR {
        return ipv4_matches_cidr(client_ip, entry);
    }
    client_ip == entry
}

fn ipv4_matches_cidr(client_ip: &str, cidr: &str) -> bool {
    let Some((network, prefix_len)) = cidr.split_once('/') else {
        return client_ip == cidr;
    };
    let Ok(prefix_len) = prefix_len.trim().parse::<u32>() else {
        return false;
    };
    if prefix_len > 32 {
        return false;
    }
    let Some(client) = parse_ipv4(client_ip) else {
        return false;
    };
    let Some(network) = parse_ipv4(network) else {
        return false;
    };
    let mask = if prefix_len == 0 {
        0
    } else {
        u32::MAX << (32 - prefix_len)
    };
    (client & mask) == (network & mask)
}

fn parse_ipv4(value: &str) -> Option<u32> {
    let mut octets = [0_u8; 4];
    for (index, part) in value.trim().split('.').enumerate() {
        if index >= 4 {
            return None;
        }
        octets[index] = part.parse().ok()?;
    }
    Some(u32::from_be_bytes(octets))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::AuthenticatedApiKeyContext;

    #[test]
    fn auth_token_rate_limit_keys_are_isolated_per_organization() {
        let tenant_scope = AuthenticatedApiKeyContext {
            api_key_id: 0,
            api_key_name_snapshot: "session".to_owned(),
            tenant_id: 100001,
            organization_id: 0,
            user_id: 30,
            group_id: 10,
            group_code: "tenant-pool".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        };
        let org_five = AuthenticatedApiKeyContext {
            organization_id: 5,
            group_code: "org-5-pool".to_owned(),
            ..tenant_scope.clone()
        };
        let org_six = AuthenticatedApiKeyContext {
            organization_id: 6,
            group_code: "org-6-pool".to_owned(),
            ..tenant_scope.clone()
        };
        assert_eq!(
            "auth-token:100001:0:30",
            invocation_rate_limit_scope_key(&tenant_scope)
        );
        assert_eq!(
            "auth-token:100001:5:30",
            invocation_rate_limit_scope_key(&org_five)
        );
        assert_ne!(
            invocation_rate_limit_scope_key(&org_five),
            invocation_rate_limit_scope_key(&org_six)
        );
    }

    #[test]
    fn api_key_rate_limit_keys_bind_tenant_and_organization_and_key() {
        let auth = AuthenticatedApiKeyContext {
            api_key_id: 101,
            api_key_name_snapshot: "sk-live".to_owned(),
            tenant_id: 100001,
            organization_id: 5,
            user_id: 30,
            group_id: 10,
            group_code: "org-5-pool".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        };
        assert_eq!(
            "api-key:100001:5:101",
            invocation_rate_limit_scope_key(&auth)
        );
    }

    #[test]
    fn allowlist_accepts_exact_and_cidr_matches() {
        let allowlist = vec!["192.168.1.1".to_owned(), "10.0.0.0/24".to_owned()];
        assert!(client_ip_allowed_by_allowlist(
            Some("192.168.1.1"),
            &allowlist
        ));
        assert!(client_ip_allowed_by_allowlist(
            Some("10.0.0.42"),
            &allowlist
        ));
        assert!(!client_ip_allowed_by_allowlist(Some("8.8.8.8"), &allowlist));
    }

    #[test]
    fn modality_restriction_admits_only_the_scoped_capability() {
        let text_only = vec!["text".to_owned()];
        for allowed in [
            RoutingCapability::Chat,
            RoutingCapability::Embedding,
            RoutingCapability::Rerank,
        ] {
            assert!(
                capability_allowed_by_policy(&text_only, allowed),
                "{allowed:?} is a text capability"
            );
        }
        for denied in [
            RoutingCapability::Image,
            RoutingCapability::Video,
            RoutingCapability::Audio,
            RoutingCapability::Music,
            // No media modality of its own: fail closed for a restricted key.
            RoutingCapability::Network,
        ] {
            assert!(
                !capability_allowed_by_policy(&text_only, denied),
                "{denied:?} must not be reachable by a text-only key"
            );
        }

        let media = vec!["image".to_owned(), "video".to_owned()];
        assert!(capability_allowed_by_policy(
            &media,
            RoutingCapability::Image
        ));
        assert!(capability_allowed_by_policy(
            &media,
            RoutingCapability::Video
        ));
        assert!(!capability_allowed_by_policy(
            &media,
            RoutingCapability::Chat
        ));

        // Stored vocabulary casing/whitespace must not weaken the check.
        let padded = vec![" IMAGE ".to_owned()];
        assert!(capability_allowed_by_policy(
            &padded,
            RoutingCapability::Image
        ));
    }

    #[test]
    fn empty_modality_restriction_is_unrestricted() {
        let unrestricted: Vec<String> = Vec::new();
        for capability in [
            RoutingCapability::Chat,
            RoutingCapability::Image,
            RoutingCapability::Audio,
            RoutingCapability::Music,
            RoutingCapability::Video,
            RoutingCapability::Embedding,
            RoutingCapability::Rerank,
            RoutingCapability::Network,
        ] {
            assert!(capability_allowed_by_policy(&unrestricted, capability));
        }
    }
}
