//! Enterprise organization API key (`ok-`) prefix helpers.
//!
//! An `ok-<upstream_id>-<secret>` key encodes the upstream supplier binding in
//! its non-secret prefix. `upstream_id = 0` identifies an organization default
//! pool key with no supplier binding. Scope is always resolved from the stored
//! API key record; these helpers only validate and read the prefix.

/// Prefix shared by every enterprise organization API key.
pub const OK_API_KEY_PREFIX: &str = "ok-";

/// Build the stored non-secret prefix for one upstream binding.
/// @param upstream_id - positive upstream supplier id, or `0` for the default pool.
/// @returns `ok-<upstream_id>-`.
pub fn ok_api_key_prefix(upstream_id: i64) -> String {
    format!("{OK_API_KEY_PREFIX}{}-", upstream_id.max(0))
}

/// Whether a stored key prefix or raw credential names the `ok-` family.
/// @param value - stored `key_prefix` or raw key text.
/// @returns true when the value starts with the `ok-` family marker.
pub fn is_ok_api_key_prefix(value: &str) -> bool {
    value.starts_with(OK_API_KEY_PREFIX)
}

/// Parse the upstream id encoded in a stored `key_prefix`.
/// @param prefix - stored `key_prefix` (`ok-<upstream_id>-`).
/// @returns the upstream id (0 for the organization default pool), or `None` when malformed.
pub fn parse_ok_api_key_upstream_id(prefix: &str) -> Option<i64> {
    let rest = prefix.strip_prefix(OK_API_KEY_PREFIX)?;
    let digits = rest.strip_suffix('-')?;
    if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    // Reject non-canonical spellings such as `ok-01-` or `ok-00-`.
    if digits.len() > 1 && digits.starts_with('0') {
        return None;
    }
    digits.parse::<i64>().ok().filter(|value| *value >= 0)
}

/// Resolves the upstream supplier an `ok-` key is bound to.
/// @param prefix - stored `key_prefix`.
/// @returns `None` when the key has no supplier binding (non-`ok-` or `ok-0-`), a positive supplier id for a bound key, or `i64::MAX` for a malformed `ok-` prefix so no supplier is eligible.
pub fn ok_api_key_bound_upstream_id(prefix: &str) -> Option<i64> {
    if !is_ok_api_key_prefix(prefix) {
        return None;
    }
    match parse_ok_api_key_upstream_id(prefix) {
        // `0` is the organization default pool: no supplier binding.
        Some(0) => None,
        Some(upstream_id) => Some(upstream_id),
        // A malformed ok- prefix authorizes no supplier.
        None => Some(i64::MAX),
    }
}

#[cfg(test)]
mod tests {
    use super::{
        is_ok_api_key_prefix, ok_api_key_bound_upstream_id, ok_api_key_prefix,
        parse_ok_api_key_upstream_id,
    };

    #[test]
    fn builds_and_parses_canonical_prefixes() {
        assert_eq!("ok-0-", ok_api_key_prefix(0));
        assert_eq!("ok-42-", ok_api_key_prefix(42));
        assert_eq!(Some(0), parse_ok_api_key_upstream_id("ok-0-"));
        assert_eq!(Some(42), parse_ok_api_key_upstream_id("ok-42-"));
        assert!(is_ok_api_key_prefix("ok-42-"));
        assert!(!is_ok_api_key_prefix("sk-abc"));
    }

    #[test]
    fn rejects_malformed_prefixes() {
        for prefix in ["ok-", "ok--", "ok-abc-", "ok-01-", "ok-42", "sk-42-"] {
            assert_eq!(
                None,
                parse_ok_api_key_upstream_id(prefix),
                "{prefix} must not parse as an ok- key prefix"
            );
        }
    }

    #[test]
    fn supplier_binding_treats_pool_and_malformed_keys_fail_closed() {
        assert_eq!(None, ok_api_key_bound_upstream_id("sk-abc"));
        assert_eq!(None, ok_api_key_bound_upstream_id("sp-abc"));
        assert_eq!(None, ok_api_key_bound_upstream_id("ok-0-"));
        assert_eq!(Some(42), ok_api_key_bound_upstream_id("ok-42-"));
        for prefix in ["ok-", "ok--", "ok-abc-", "ok-01-", "ok-42"] {
            assert_eq!(
                Some(i64::MAX),
                ok_api_key_bound_upstream_id(prefix),
                "{prefix} must authorize no supplier"
            );
        }
    }
}
