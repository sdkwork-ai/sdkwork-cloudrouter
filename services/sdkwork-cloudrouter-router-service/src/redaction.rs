//! Shared credential redaction for error messages.
//!
//! Single source of truth for masking `sk-<token>`, `sp-<token>`,
//! `ok-<upstream>-<token>`, and `Bearer <token>` material before it reaches API
//! clients. Both the
//! invocation pipeline (`response_normalization`) and the gateway HTTP layer
//! (`invocation_http`) must use this function so redaction behavior cannot
//! drift between paths.

use sdkwork_cloudrouter_security::REDACTED;

/// Gateway API key prefixes that must be redacted wherever they appear.
/// `sk-` identifies standard gateway API keys; `sp-` identifies platform
/// keys; `ok-` identifies organization-scoped enterprise upstream keys.
const GATEWAY_KEY_PREFIXES: [&str; 3] = ["sk-", "sp-", "ok-"];

/// Upstream provider credential prefixes that providers echo back in their own
/// error messages.
///
/// Redacting only the gateway's own key families leaves a shared upstream
/// credential visible to the calling tenant whenever a provider rejects a
/// request and repeats the key it was given (`API key not valid. Please pass a
/// valid API key.` from Google, `Invalid API Key` from Groq, and so on). These
/// are the documented stable prefixes of the vendor key families this gateway
/// dials; the token scan requires at least eight further token characters, so
/// ordinary prose is not rewritten.
const PROVIDER_KEY_PREFIXES: [&str; 5] = ["AIza", "gsk_", "xai-", "hf_", "r8_"];

/// Redact credential-like material from error messages before they are
/// returned to API clients.
///
/// Scans for common credential patterns — gateway and provider API key
/// prefixes, labeled secrets, and `Bearer` authorization tokens — and replaces
/// the secret portion with the `[REDACTED]` sentinel so that no raw credential
/// material leaks through error responses, audit records, or traces.
pub fn redact_sensitive_tokens(message: &str) -> String {
    let mut result = redact_labeled_secrets(message);
    for prefix in GATEWAY_KEY_PREFIXES
        .into_iter()
        .chain(PROVIDER_KEY_PREFIXES)
    {
        result = redact_prefixed_tokens(&result, prefix);
    }
    redact_bearer_tokens(&result)
}

/// Replace `api key: <value>` style labeled secrets (also `apikey`,
/// `api-key`, `key`, `credential`, `secret`) with the `[REDACTED]` sentinel
/// while keeping the label for readability. Upstream providers commonly echo
/// the rejected credential in their error message
/// (`Your api key: <value> is invalid`); without this pass a non-`sk-`
/// prefixed key (or the plaintext key itself) would reach clients and logs.
fn redact_labeled_secrets(input: &str) -> String {
    const LABELS: [&str; 6] = [
        "api key: ",
        "apikey: ",
        "api-key: ",
        "key: ",
        "credential: ",
        "secret: ",
    ];
    let lower = input.to_ascii_lowercase();
    let mut result = String::with_capacity(input.len());
    let mut last_end = 0;
    let mut search = 0;
    loop {
        let mut matched: Option<(usize, usize)> = None;
        for label in LABELS {
            if let Some(pos) = lower[search..].find(label) {
                let abs = search + pos;
                if matched.is_none_or(|(current, _)| abs < current) {
                    matched = Some((abs, label.len()));
                }
            }
        }
        let Some((label_start, label_len)) = matched else {
            result.push_str(&input[last_end..]);
            break;
        };
        result.push_str(&input[last_end..label_start]);
        let value_start = label_start + label_len;
        let value_end = input[value_start..]
            .find(|c: char| c.is_whitespace() || c == ',' || c == '.' || c == ';' || c == '"')
            .map(|rel| value_start + rel)
            .unwrap_or(input.len());
        result.push_str(&input[label_start..value_start]);
        result.push_str(REDACTED);
        last_end = value_end;
        search = value_end;
    }
    result
}

/// Replace `<prefix><token>` patterns (case-insensitive, 8+ alphanumeric
/// chars) with `<prefix>[REDACTED]`.
fn redact_prefixed_tokens(input: &str, prefix: &str) -> String {
    let mut result = String::with_capacity(input.len());
    let bytes = input.as_bytes();
    let prefix_bytes = prefix.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        // Check for the prefix (case-insensitive) at current position. The
        // cursor always sits on a UTF-8 char boundary (initially 0, then
        // advanced by whole characters or across the matched ASCII prefix),
        // so mid-character false matches are impossible by construction.
        if i + prefix_bytes.len() <= bytes.len()
            && bytes[i..i + prefix_bytes.len()]
                .iter()
                .zip(prefix_bytes)
                .all(|(left, right)| left.eq_ignore_ascii_case(right))
        {
            // Count token characters after the prefix. Vendor key families
            // embed separators inside the token (OpenAI project keys look
            // like `sk-proj-...`), so `-` and `_` continue the token; any
            // other punctuation, whitespace, quote, or non-ASCII byte ends
            // it. The scan only advances over ASCII token bytes, so the
            // stopping position is always a valid char boundary.
            let token_start = i + prefix_bytes.len();
            let mut token_end = token_start;
            while token_end < bytes.len()
                && (bytes[token_end].is_ascii_alphanumeric()
                    || matches!(bytes[token_end], b'-' | b'_'))
            {
                token_end += 1;
            }
            // The trailing separators are not part of the secret; trim them
            // so `sk-proj-` followed by a non-token character does not fold
            // the separator into the redaction.
            while token_end > token_start && matches!(bytes[token_end - 1], b'-' | b'_') {
                token_end -= 1;
            }
            if token_end - token_start >= 8 {
                result.push_str(prefix);
                result.push_str(REDACTED);
                i = token_end;
                continue;
            }
        }
        // Copy the whole UTF-8 character so multibyte text (e.g. Chinese
        // provider error messages) survives redaction byte-for-byte instead
        // of being rewritten as Latin-1 mojibake.
        let ch = input[i..].chars().next().unwrap_or('\u{fffd}');
        result.push(ch);
        i += ch.len_utf8();
    }
    result
}

/// Replace `Bearer <token>` patterns (case-insensitive, 8+ token chars)
/// with `Bearer [REDACTED]`.
fn redact_bearer_tokens(input: &str) -> String {
    let lower = input.to_ascii_lowercase();
    let mut result = String::with_capacity(input.len());
    let bearer = "bearer ";
    let mut last_end = 0;
    let mut search = 0;
    while let Some(pos) = lower[search..].find(bearer) {
        let abs = search + pos;
        result.push_str(&input[last_end..abs]);
        let token_start = abs + bearer.len();
        let token_end = input[token_start..]
            .find(|c: char| !c.is_ascii_alphanumeric() && c != '.' && c != '-' && c != '_')
            .map(|rel| token_start + rel)
            .unwrap_or(input.len());
        if token_end - token_start >= 8 {
            result.push_str("Bearer ");
            result.push_str(REDACTED);
        } else {
            result.push_str(&input[abs..token_end]);
        }
        last_end = token_end;
        search = token_end;
    }
    result.push_str(&input[last_end..]);
    result
}

#[cfg(test)]
mod tests {
    use super::redact_sensitive_tokens;

    #[test]
    fn redacts_long_sk_tokens_and_bearer_credentials() {
        assert_eq!(
            "sk-[REDACTED]",
            redact_sensitive_tokens("upstream rejected sk-abcdefghijklmnop secret")
                .split_whitespace()
                .find(|word| word.starts_with("sk-"))
                .unwrap()
        );
        assert!(
            redact_sensitive_tokens("auth failed: Bearer eyJhbGciOiJIUzI1NiJ9.token.value")
                .contains("Bearer [REDACTED]"),
            "long bearer credentials must be redacted"
        );
    }

    #[test]
    fn redacts_hyphenated_vendor_key_families() {
        // OpenAI project keys embed separators inside the token
        // (`sk-proj-...`); the token scan must span them so an echoed
        // project key cannot survive provider error passthrough.
        let redacted = redact_sensitive_tokens(
            "Incorrect API key provided: sk-proj-AbCdEfGh1234567890IjKlMn.",
        );
        assert!(
            !redacted.contains("AbCdEfGh1234567890"),
            "hyphenated sk- token body must never survive redaction: {redacted}"
        );
        assert!(
            redacted.contains("sk-[REDACTED]"),
            "hyphenated sk- key must collapse to the sentinel: {redacted}"
        );
        // A short hyphenated fragment is not a key and must stay intact.
        assert_eq!(
            "sk-ab-cd",
            redact_sensitive_tokens("check sk-ab-cd trailing")
                .split_whitespace()
                .find(|word| word.starts_with("sk-"))
                .unwrap()
        );
    }

    #[test]
    fn redacts_sp_prefixed_gateway_keys() {
        assert_eq!(
            "sp-[REDACTED]",
            redact_sensitive_tokens("rejected sp-abcdefghijklmnop secret")
                .split_whitespace()
                .find(|word| word.starts_with("sp-"))
                .unwrap()
        );
        assert!(
            !redact_sensitive_tokens("sp-abcdefghijklmnop").contains("abcdefghijklmnop"),
            "the raw sp- token body must never survive redaction"
        );
        assert!(
            redact_sensitive_tokens("upstream echoed SP-QWERTYUIOPASDFGHJK raw")
                .contains("sp-[REDACTED]"),
            "sp- keys must be redacted case-insensitively (prefix normalized)"
        );
        assert!(
            !redact_sensitive_tokens("upstream echoed SP-QWERTYUIOPASDFGHJK raw")
                .contains("QWERTYUIOPASDFGHJK"),
            "uppercase sp- token body must never survive redaction"
        );
    }

    #[test]
    fn redacts_ok_organization_keys() {
        let redacted = redact_sensitive_tokens("rejected ok-42-abcdefghijklmnopqrstuv secret");
        assert!(
            !redacted.contains("abcdefghijklmnopqrstuv"),
            "the raw ok- token body must never survive redaction: {redacted}"
        );
        assert!(redacted.contains("ok-[REDACTED]"), "{redacted}");
        assert!(
            !redact_sensitive_tokens("upstream echoed OK-7-QWERTYUIOPASDFGHJK raw")
                .contains("QWERTYUIOPASDFGHJK"),
            "ok- keys must be redacted case-insensitively"
        );
    }

    #[test]
    fn redacts_multiple_prefixes_in_one_message() {
        let redacted =
            redact_sensitive_tokens("sk-abcdefghijklmnop and sp-qrstuvwxyzabcd both leaked");
        assert!(
            !redacted.contains("abcdefghijklmnop"),
            "sk- token must be redacted"
        );
        assert!(
            !redacted.contains("qrstuvwxyzabcd"),
            "sp- token must be redacted"
        );
        assert!(redacted.contains("sk-[REDACTED]") && redacted.contains("sp-[REDACTED]"));
    }

    #[test]
    fn keeps_short_sk_prefixes_and_plain_text() {
        assert_eq!("sk-abc", redact_sensitive_tokens("sk-abc"));
        assert_eq!("sp-abc", redact_sensitive_tokens("sp-abc"));
        assert_eq!("ok-42-abc", redact_sensitive_tokens("ok-42-abc"));
        assert_eq!(
            "provider returned status 500",
            redact_sensitive_tokens("provider returned status 500")
        );
    }

    #[test]
    fn preserves_multibyte_text_outside_redactions() {
        // Provider error bodies are frequently non-English; the prefixed-token
        // scanner must copy whole UTF-8 characters so Chinese (and any other
        // multibyte) text survives byte-for-byte instead of collapsing into
        // Latin-1 mojibake.
        let message = "上游返回错误：您的 api key 已失效，请检查配置";
        assert_eq!(message, redact_sensitive_tokens(message));
        let japanese = "エラー：認証に失敗しました";
        assert_eq!(japanese, redact_sensitive_tokens(japanese));
    }

    #[test]
    fn redacts_provider_key_families_echoed_by_upstreams() {
        // Google rejects with `API key not valid. Please pass a valid API key.`
        // and providers commonly repeat the key they were given. A shared
        // upstream credential must never reach the calling tenant.
        let google = redact_sensitive_tokens(
            "API key not valid: AIzaSyD-ExampleKeyMaterial1234567890abcdef",
        );
        assert!(
            !google.contains("ExampleKeyMaterial1234567890"),
            "google key body must never survive redaction: {google}"
        );
        assert!(google.contains("AIza[REDACTED]"), "{google}");

        for (message, leaked, sentinel) in [
            (
                "Invalid API Key gsk_abcdefghijklmnopqrst",
                "abcdefghijklmnopqrst",
                "gsk_[REDACTED]",
            ),
            (
                "bad key xai-abcdefghijklmnopqrst",
                "abcdefghijklmnopqrst",
                "xai-[REDACTED]",
            ),
            (
                "token hf_abcdefghijklmnopqrst rejected",
                "abcdefghijklmnopqrst",
                "hf_[REDACTED]",
            ),
            (
                "token r8_abcdefghijklmnopqrst rejected",
                "abcdefghijklmnopqrst",
                "r8_[REDACTED]",
            ),
        ] {
            let redacted = redact_sensitive_tokens(message);
            assert!(
                !redacted.contains(leaked),
                "{message} leaked its token body: {redacted}"
            );
            assert!(redacted.contains(sentinel), "{message} -> {redacted}");
        }
    }

    #[test]
    fn provider_prefixes_do_not_rewrite_ordinary_prose() {
        // Short fragments and prose that merely contains the letters survive.
        assert_eq!(
            "the AIza prefix is reserved",
            redact_sensitive_tokens("the AIza prefix is reserved")
        );
        assert_eq!(
            "status 500 from hf_ upstream",
            redact_sensitive_tokens("status 500 from hf_ upstream")
        );
    }

    #[test]
    fn redacts_leaked_key_inside_multibyte_message() {
        // Label pass: `api key: <value>` collapses before the prefixed-token
        // scanner runs.
        let labeled =
            redact_sensitive_tokens("上游返回错误：您的 api key: sk-abcdefghijklmnop 已失效");
        assert!(
            !labeled.contains("abcdefghijklmnop"),
            "the raw sk- token body must never survive redaction: {labeled}"
        );
        assert!(
            labeled.contains("上游返回错误：您的 api key: [REDACTED] 已失效"),
            "surrounding Chinese text must be preserved around the redacted key: {labeled}"
        );
        // Prefixed pass: a bare `sk-` token inside multibyte text is
        // redacted while the surrounding characters survive.
        let bare = redact_sensitive_tokens("上游返回错误：sk-abcdefghijklmnop 已失效");
        assert!(
            !bare.contains("abcdefghijklmnop"),
            "the raw sk- token body must never survive redaction: {bare}"
        );
        assert!(
            bare.contains("上游返回错误：sk-[REDACTED] 已失效"),
            "surrounding Chinese text must be preserved around the redacted key: {bare}"
        );
    }
}
