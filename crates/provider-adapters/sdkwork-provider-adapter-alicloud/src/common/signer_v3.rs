//! Compatibility re-exports for AliCloud ACS V3 signing.
//! Canonical implementation lives in `sdkwork-open-libs` (`sdkwork_open_aliyun::acs3`).

pub use sdkwork_open_aliyun::acs3::{
    AliCloudCredentials, SignedRequest, canonical_query_string, epoch_to_iso8601_utc, sign,
};

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeMap;

    #[test]
    fn sign_produces_non_empty_authorization() {
        let creds = AliCloudCredentials::new("LTAI5tFakeKeyId", "FakeKeySecret0123456789");
        let mut headers = BTreeMap::new();
        headers.insert("host".to_owned(), "dashscope.aliyuncs.com".to_owned());
        headers.insert("x-acs-action".to_owned(), "GenerateText".to_owned());
        headers.insert("x-acs-version".to_owned(), "2023-06-01".to_owned());
        let signed = sign(&creds, "POST", "/api/v1/services/aigc/text-generation/generation", &[], &headers, b"{}");
        assert!(signed.authorization.starts_with("ACS3-HMAC-SHA256 Credential=LTAI5tFakeKeyId,"));
        assert!(signed.authorization.contains("Signature="));
        assert!(signed.date.ends_with('Z'));
    }

    #[test]
    fn canonical_query_string_sorts_and_encodes() {
        assert_eq!(canonical_query_string(&[("b", "2"), ("a", "1"), ("c", "x y")]), "a=1&b=2&c=x%20y");
    }

    #[test]
    fn epoch_to_iso8601_known_value() {
        assert_eq!(epoch_to_iso8601_utc(1_782_518_400), "2026-06-27T00:00:00Z");
    }
}
