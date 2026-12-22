use std::sync::LazyLock;

use axum::{
    body::Body,
    extract::Request,
    http::{Method, StatusCode},
    response::IntoResponse,
    Router,
};
use serde_json::Value;
use tower::ServiceExt;

use crate::official_open_api_paths::{
    canonical_official_open_api_path, representative_official_open_api_path,
};

const CLOUDROUTER_OPEN_API: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json"
));
const PAYMENT_OPEN_API: &str = include_str!("../specs/payment-aggregate-openapi.json");
const PAAS_OPEN_API: &str = include_str!("../specs/paas-openapi.json");
const IAAS_OPEN_API: &str = include_str!("../specs/cloud-services-openapi.json");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OpenApiCapability {
    Agent,
    Audio,
    Drive,
    Iaas,
    Image,
    Knowledgebase,
    Llm,
    Memory,
    Paas,
    Payment,
    Video,
}

#[derive(Debug)]
struct OwnedOperation {
    method: Method,
    path_pattern: String,
    /// Literal path segments before the first `{parameter}` in `path_pattern`.
    ///
    /// A necessary condition for a match, precomputed once so the per-request
    /// capability lookup can reject almost every operation by comparing a
    /// handful of segments instead of calling `matches_path_pattern`, which
    /// splits both the pattern and the request path into freshly allocated
    /// segment vectors on every attempt.
    static_segments: Vec<String>,
    /// Legacy namespaced row recorded on a vendor operation promoted to its
    /// official root path. The runtime still accepts this path, so capability
    /// and protocol lookup must match it as well.
    legacy_path_pattern: Option<String>,
    legacy_static_segments: Vec<String>,
    capability: OpenApiCapability,
    external_protocol_id: Option<String>,
}

static OWNED_OPERATIONS: LazyLock<Vec<OwnedOperation>> = LazyLock::new(|| {
    let mut operations = Vec::new();
    append_tagged_operations(&mut operations, CLOUDROUTER_OPEN_API);
    append_single_capability_operations(
        &mut operations,
        PAYMENT_OPEN_API,
        OpenApiCapability::Payment,
    );
    append_single_capability_operations(&mut operations, PAAS_OPEN_API, OpenApiCapability::Paas);
    append_single_capability_operations(&mut operations, IAAS_OPEN_API, OpenApiCapability::Iaas);
    operations
});

pub fn open_api_capability_for_request(method: &Method, path: &str) -> Option<OpenApiCapability> {
    if let Some(capability) = schema_capability(path) {
        return Some(capability);
    }
    if let Some(operation) = owned_operation_for(method, path) {
        return Some(operation.capability);
    }
    let lookup_path = official_lookup_path(path);
    let lookup_path = lookup_path.as_str();
    schema_capability(lookup_path).or_else(|| {
        owned_operation_for(method, lookup_path).map(|operation| operation.capability)
    })
}

/// Returns the operation-scoped external wire protocol id declared by the
/// Cloud Router OpenAPI contract for a matching method and path.
pub fn external_protocol_id_for_request(method: &Method, path: &str) -> Option<String> {
    if let Some(operation) = owned_operation_for(method, path) {
        return operation.external_protocol_id.clone();
    }
    let lookup_path = official_lookup_path(path);
    let lookup_path = lookup_path.as_str();
    owned_operation_for(method, lookup_path)
        .and_then(|operation| operation.external_protocol_id.clone())
}

fn owned_operation_for(method: &Method, path: &str) -> Option<&'static OwnedOperation> {
    OWNED_OPERATIONS
        .iter()
        .find(|operation| operation_matches(operation, method, path))
}

fn operation_matches(
    operation: &OwnedOperation,
    method: &Method,
    lookup_path: &str,
) -> bool {
    if operation.method != *method {
        return false;
    }
    if path_carries_static_segments(lookup_path, &operation.static_segments)
        && sdkwork_cloudrouter_contract::matches_path_pattern(
            operation.path_pattern.as_str(),
            lookup_path,
        )
    {
        return true;
    }
    operation.legacy_path_pattern.as_deref().is_some_and(|legacy| {
        path_carries_static_segments(lookup_path, &operation.legacy_static_segments)
            && sdkwork_cloudrouter_contract::matches_path_pattern(legacy, lookup_path)
    })
}

/// The published canonical path used to answer capability/protocol questions
/// for an official-root request. The request URI itself is never rewritten
/// here: colliding official paths must reach the model-aware classifier with
/// their original path.
fn official_lookup_path(path: &str) -> String {
    if let Some(canonical) = canonical_official_open_api_path(path) {
        return representative_official_open_api_path(&canonical).unwrap_or(canonical);
    }
    representative_official_open_api_path(path).unwrap_or_else(|| path.to_owned())
}

pub fn open_api_capability_router(upstream: Router, capability: OpenApiCapability) -> Router {
    Router::new().fallback(move |request: Request<Body>| {
        let upstream = upstream.clone();
        async move {
            if open_api_capability_for_request(request.method(), request.uri().path())
                != Some(capability)
            {
                return StatusCode::NOT_FOUND.into_response();
            }

            match upstream.oneshot(request).await {
                Ok(response) => response,
                Err(error) => match error {},
            }
        }
    })
}

fn schema_capability(path: &str) -> Option<OpenApiCapability> {
    match path {
        "/openapi.json" | "/openapi/schema-tabs.json" => Some(OpenApiCapability::Llm),
        "/payments/v3/openapi.json" => Some(OpenApiCapability::Payment),
        "/paas/v3/openapi.json" => Some(OpenApiCapability::Paas),
        "/cloud/v3/openapi.json" => Some(OpenApiCapability::Iaas),
        _ => None,
    }
}

#[cfg(test)]
mod official_root_alias_tests {
    use super::{open_api_capability_for_request, OpenApiCapability};
    use axum::http::Method;

    #[test]
    fn official_root_aliases_resolve_to_the_published_capability() {
        let cases = [
            (Method::POST, "/v1/messages", OpenApiCapability::Llm),
            (
                Method::POST,
                "/v1beta/models/gemini-2.5-pro:generateContent",
                OpenApiCapability::Llm,
            ),
            (
                Method::POST,
                "/v1beta/openai/chat/completions",
                OpenApiCapability::Llm,
            ),
            (
                Method::POST,
                "/compatible-mode/v1/chat/completions",
                OpenApiCapability::Llm,
            ),
            (
                Method::POST,
                "/api/paas/v4/images/generations",
                OpenApiCapability::Image,
            ),
            (Method::POST, "/ent/v2/text2video", OpenApiCapability::Video),
            (
                Method::POST,
                "/v1/videos/generations",
                OpenApiCapability::Video,
            ),
            (
                Method::GET,
                "/api/v3/contents/generations/tasks/task-1",
                OpenApiCapability::Video,
            ),
            (
                Method::POST,
                "/v1/music/generations",
                OpenApiCapability::Audio,
            ),
            (
                Method::POST,
                "/v1/videos/text2video",
                OpenApiCapability::Video,
            ),
            (
                Method::POST,
                "/v1/videos/image2video",
                OpenApiCapability::Video,
            ),
            (Method::GET, "/v1/files/retrieve", OpenApiCapability::Video),
        ];
        for (method, path, expected) in cases {
            assert_eq!(
                Some(expected),
                open_api_capability_for_request(&method, path),
                "{method} {path}"
            );
        }
    }

    #[test]
    fn unknown_official_root_paths_still_fail_closed() {
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::POST, "/api/v3/not-a-real-operation")
        );
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::POST, "/ent/v2/not-a-real-operation")
        );
    }
}

fn append_tagged_operations(operations: &mut Vec<OwnedOperation>, document: &str) {
    append_operations(operations, document, |operation| {
        operation
            .get("tags")
            .and_then(Value::as_array)
            .and_then(|tags| tags.first())
            .and_then(Value::as_str)
            .map(capability_from_tag)
            .unwrap_or(OpenApiCapability::Llm)
    });
}

fn append_single_capability_operations(
    operations: &mut Vec<OwnedOperation>,
    document: &str,
    capability: OpenApiCapability,
) {
    append_operations(operations, document, |_| capability);
}

fn append_operations(
    operations: &mut Vec<OwnedOperation>,
    document: &str,
    capability: impl Fn(&Value) -> OpenApiCapability,
) {
    let document: Value =
        serde_json::from_str(document).expect("embedded CloudRouter OpenAPI must be valid JSON");
    let paths = document
        .get("paths")
        .and_then(Value::as_object)
        .expect("embedded CloudRouter OpenAPI must declare paths");

    for (path, path_item) in paths {
        let Some(path_item) = path_item.as_object() else {
            continue;
        };
        for (method, operation) in path_item {
            let method = method.to_ascii_uppercase();
            let Ok(method) = Method::from_bytes(method.as_bytes()) else {
                continue;
            };
            if !matches!(
                method,
                Method::GET
                    | Method::POST
                    | Method::PUT
                    | Method::PATCH
                    | Method::DELETE
                    | Method::HEAD
                    | Method::OPTIONS
            ) {
                continue;
            }
            operations.push(OwnedOperation {
                method,
                static_segments: static_path_segments(path),
                path_pattern: path.clone(),
                legacy_path_pattern: operation
                    .get("x-sdkwork-legacy-contract-path")
                    .and_then(Value::as_str)
                    .map(str::to_owned),
                legacy_static_segments: operation
                    .get("x-sdkwork-legacy-contract-path")
                    .and_then(Value::as_str)
                    .map(static_path_segments)
                    .unwrap_or_default(),
                capability: capability(operation),
                external_protocol_id: operation
                    .get("x-sdkwork-external-protocol-id")
                    .and_then(Value::as_str)
                    .map(str::to_owned),
            });
        }
    }
}

/// Splits a pattern's literal leading segments the same way
/// [`sdkwork_cloudrouter_contract::matches_path_pattern`] splits a path.
///
/// A segment is literal only while it contains no `{parameter}` span. Mixed
/// segments such as `/black_forest_labs/v1/flux-{model}` carry a literal prefix
/// inside the value, so they must not be compared for equality here: doing so
/// rejected every real request before the pattern matcher could accept it.
fn static_path_segments(pattern: &str) -> Vec<String> {
    pattern
        .trim_matches('/')
        .split('/')
        .take_while(|segment| !segment.contains('{'))
        .filter(|segment| !segment.is_empty())
        .map(str::to_owned)
        .collect()
}

/// Sound fast reject for the capability lookup.
///
/// `matches_path_pattern` requires every literal pattern segment to equal the
/// corresponding request segment, so a mismatch inside this prefix can never
/// match. Comparing *segments* rather than raw text keeps the outcome identical
/// to the matcher for paths carrying empty segments, which its `split_path`
/// drops (`/v1//chat/completions` still matches `/v1/chat/completions`).
fn path_carries_static_segments(path: &str, expected: &[String]) -> bool {
    let mut segments = path
        .trim_matches('/')
        .split('/')
        .filter(|segment| !segment.is_empty());
    expected
        .iter()
        .all(|want| segments.next() == Some(want.as_str()))
}

fn capability_from_tag(tag: &str) -> OpenApiCapability {
    let family = tag.split('/').next().unwrap_or(tag);
    match family {
        "Assistants" => OpenApiCapability::Agent,
        // `Music` is a documentation-facing family split out of `Audio` (the
        // reference lists music vendors separately from speech and sound
        // effects); the capability router has no separate music arm, so music
        // traffic is claimed by the audio router exactly as before.
        "Audio" | "Music" | "Realtime" => OpenApiCapability::Audio,
        "Containers" | "Files" | "Uploads" => OpenApiCapability::Drive,
        "Images" => OpenApiCapability::Image,
        "Vector Stores" => OpenApiCapability::Knowledgebase,
        "Conversations" => OpenApiCapability::Memory,
        "Videos" => OpenApiCapability::Video,
        _ => OpenApiCapability::Llm,
    }
}

#[cfg(test)]
mod tests {
    use super::{open_api_capability_for_request, OpenApiCapability, CLOUDROUTER_OPEN_API};
    use axum::http::Method;

    #[test]
    fn every_published_operation_resolves_to_its_tagged_capability() {
        let document: serde_json::Value =
            serde_json::from_str(CLOUDROUTER_OPEN_API).expect("OpenAPI document is valid JSON");
        let paths = document["paths"]
            .as_object()
            .expect("OpenAPI document declares paths");
        let mut operation_count = 0;

        for (path, path_item) in paths {
            let Some(operations) = path_item.as_object() else {
                continue;
            };
            for (method, operation) in operations {
                let Ok(method) = Method::from_bytes(method.to_ascii_uppercase().as_bytes()) else {
                    continue;
                };
                if !matches!(
                    method,
                    Method::GET
                        | Method::POST
                        | Method::PUT
                        | Method::PATCH
                        | Method::DELETE
                        | Method::HEAD
                        | Method::OPTIONS
                ) {
                    continue;
                }

                let family = operation["tags"]
                    .as_array()
                    .and_then(|tags| tags.first())
                    .and_then(serde_json::Value::as_str)
                    .map(|tag| tag.split('/').next().unwrap_or(tag))
                    .unwrap_or("");
                let expected = match family {
                    "Assistants" => OpenApiCapability::Agent,
                    "Audio" | "Music" | "Realtime" => OpenApiCapability::Audio,
                    "Containers" | "Files" | "Uploads" => OpenApiCapability::Drive,
                    "Images" => OpenApiCapability::Image,
                    "Vector Stores" => OpenApiCapability::Knowledgebase,
                    "Conversations" => OpenApiCapability::Memory,
                    "Videos" => OpenApiCapability::Video,
                    _ => OpenApiCapability::Llm,
                };
                assert_eq!(
                    Some(expected),
                    open_api_capability_for_request(&method, path),
                    "published operation {method} {path} must reach its {family} capability"
                );
                operation_count += 1;
            }
        }

        assert!(
            operation_count > 0,
            "OpenAPI contract must publish operations"
        );
    }

    #[test]
    fn resolves_each_open_api_capability_from_authoritative_operations() {
        let cases = [
            (Method::POST, "/v1/assistants", OpenApiCapability::Agent),
            (Method::POST, "/v1/audio/speech", OpenApiCapability::Audio),
            (Method::POST, "/v1/files", OpenApiCapability::Drive),
            (
                Method::POST,
                "/cloud/v3/iaas/compute/instances",
                OpenApiCapability::Iaas,
            ),
            (
                Method::POST,
                "/v1/images/generations",
                OpenApiCapability::Image,
            ),
            (
                Method::POST,
                "/v1/vector_stores/vector-1/search",
                OpenApiCapability::Knowledgebase,
            ),
            (Method::POST, "/v1/chat/completions", OpenApiCapability::Llm),
            (Method::POST, "/v1/conversations", OpenApiCapability::Memory),
            (
                Method::POST,
                "/paas/v3/ocr/recognitions",
                OpenApiCapability::Paas,
            ),
            (
                Method::POST,
                "/payments/v3/payment_intents",
                OpenApiCapability::Payment,
            ),
            (Method::POST, "/v1/videos", OpenApiCapability::Video),
            // TypeSafe AI publishes no OpenAI-compatible chat surface at all:
            // the vendor-native System One endpoint is the only door its
            // catalog models have, so the inbound gate must claim it or every
            // request to that vendor 404s before routing.
            (
                Method::POST,
                "/typesafe/v1/systemone",
                OpenApiCapability::Llm,
            ),
            // `Music/*` is a documentation-facing family split out of `Audio`
            // (music vendors are listed apart from speech and sound effects).
            // The capability router has no separate music arm, so a music door
            // must still be claimed by the audio router — falling through to the
            // `_ => Llm` arm would route it as an LLM request.
            (
                // A vendor path may embed a parameter inside a literal segment
                // (`flux-{model}`); the fast reject must stop before that
                // segment and let the pattern matcher compare the prefix.
                Method::POST,
                "/black_forest_labs/v1/flux-3-image",
                OpenApiCapability::Image,
            ),
            (
                Method::POST,
                "/suno/v1/music/generations",
                OpenApiCapability::Audio,
            ),
            (
                Method::POST,
                "/mureka/v1/song/generate",
                OpenApiCapability::Audio,
            ),
            (
                Method::POST,
                "/elevenlabs/v1/music",
                OpenApiCapability::Audio,
            ),
        ];

        for (method, path, expected) in cases {
            assert_eq!(
                Some(expected),
                open_api_capability_for_request(&method, path)
            );
        }
    }

    #[test]
    fn empty_segments_do_not_change_capability_resolution() {
        // `matches_path_pattern` drops empty segments, so the precomputed
        // literal guard must never prune a path the matcher would have accepted.
        assert_eq!(
            Some(OpenApiCapability::Llm),
            open_api_capability_for_request(&Method::POST, "/v1//chat/completions")
        );
    }

    #[test]
    fn does_not_claim_unknown_or_wrong_method_routes() {
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::GET, "/v1/embeddings")
        );
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::GET, "/not-an-api")
        );
        // Gateway-native balance endpoint was retired from the open-api
        // authority; the capability resolver no longer claims it.
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::GET, "/v1/user/balance")
        );
        // Near misses of a declared path must stay unclaimed: the precomputed
        // literal prefix is only a fast reject, never the whole decision.
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::POST, "/v1/assistantsX")
        );
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::POST, "/v2/assistants")
        );
        // The TypeSafe door is method-specific: the contract publishes only
        // `POST /typesafe/v1/systemone`, so a GET must not be claimed by any
        // capability arm.
        assert_eq!(
            None,
            open_api_capability_for_request(&Method::GET, "/typesafe/v1/systemone")
        );
    }

    /// The published capability routers are mounted per family, and each one
    /// answers `404` for any request whose capability does not match its own —
    /// that is the whole gate. So a *missing* family router is not a routing
    /// mistake the composition can detect: every request to that family simply
    /// 404s on a published path.
    ///
    /// This pins the complete variant set. A new `OpenApiCapability` variant is
    /// a new family router that has to be mounted in
    /// `sdkwork-api-cloudrouter-assembly`; adding it here forces that wiring to
    /// be considered instead of leaving its operations silently unreachable.
    #[test]
    fn every_open_api_capability_family_is_enumerated() {
        // Arrange by request, not by hand-written variant list: every family is
        // asserted through a real published path so this table cannot drift from
        // the contract the way a bare variant list would.
        let families = [
            (Method::POST, "/v1/assistants", OpenApiCapability::Agent),
            (Method::POST, "/v1/audio/speech", OpenApiCapability::Audio),
            (Method::POST, "/v1/files", OpenApiCapability::Drive),
            (
                Method::POST,
                "/cloud/v3/iaas/compute/instances",
                OpenApiCapability::Iaas,
            ),
            (
                Method::POST,
                "/v1/images/generations",
                OpenApiCapability::Image,
            ),
            (
                Method::POST,
                "/v1/vector_stores/vector-1/search",
                OpenApiCapability::Knowledgebase,
            ),
            (Method::POST, "/v1/chat/completions", OpenApiCapability::Llm),
            (Method::POST, "/v1/conversations", OpenApiCapability::Memory),
            (
                Method::POST,
                "/paas/v3/ocr/recognitions",
                OpenApiCapability::Paas,
            ),
            (
                Method::POST,
                "/payments/v3/payment_intents",
                OpenApiCapability::Payment,
            ),
            (Method::POST, "/v1/videos", OpenApiCapability::Video),
        ];
        assert_eq!(
            11,
            families.len(),
            "OpenApiCapability gained or lost a family; mount its router in sdkwork-api-cloudrouter-assembly"
        );

        // A family nobody can reach would mount a router that never answers, so
        // every variant must be claimed by at least one published operation.
        for (method, path, family) in families {
            assert_eq!(
                Some(family),
                open_api_capability_for_request(&method, path),
                "{method} {path} must resolve to its capability family"
            );
        }
    }
}
