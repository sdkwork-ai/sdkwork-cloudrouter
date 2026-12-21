//! Official vendor base-URL compatibility.
//!
//! The open-api contract historically published every vendor behind a private
//! `/<vendor>` namespace (`/anthropic/v1/messages`, `/google/v1beta/...`).
//! Vendor SDKs and CLIs only replace the host of their official base URL, so a
//! request arrives at the official root path (`/v1/messages`,
//! `/v1beta/models/...`, `/ent/v2/...`).
//!
//! This module maps those official root paths onto the canonical namespaced
//! path the router already classifies. The namespaced paths (including the
//! `/anthropic` compatibility face used by DeepSeek, Moonshot, Zhipu and the
//! other Anthropic-compatible vendors) stay valid unchanged.
//!
//! Two mappings exist:
//!
//! * [`canonical_official_open_api_path`] — an unambiguous rewrite used for
//!   request classification.
//! * [`representative_official_open_api_path`] — only used to answer
//!   capability/protocol questions for official paths shared by several
//!   vendors (for example `/v1/videos/generations`). The request itself keeps
//!   its original path so the model-aware classifier can pick the vendor.

/// Top-level prefixes that carry official (host-replaced) open-api paths.
///
/// `/v1` is already declared by the gateway; these are the remaining official
/// base paths. They are added to the open-api surface prefix set so the Web
/// Framework classifies the request as open-api before routing.
pub const OFFICIAL_OPEN_API_ROOT_PREFIXES: &[&str] = &[
    "/v1beta",
    "/upload/v1beta",
    "/ent/v2",
    "/dream-machine/v1",
    "/openapi/v2",
    "/v2beta",
    "/api/v3",
    "/api/v1",
    "/api/paas/v4",
    "/api/anthropic",
    "/api/compatible",
    "/apps/anthropic",
    "/step_plan",
    "/compatible-mode/v1",
    "/openai/v1",
    "/v2/chat",
    "/responses",
];

fn prefix_match<'a>(path: &'a str, prefix: &str) -> Option<&'a str> {
    if path == prefix {
        Some("")
    } else {
        path.strip_prefix(prefix)
            .filter(|rest| rest.starts_with('/'))
    }
}

fn prefixed(path: &str, prefix: &str, replacement: &str) -> Option<String> {
    prefix_match(path, prefix).map(|rest| format!("{replacement}{rest}"))
}

/// Rewrites an unambiguous official root path to the canonical namespaced path.
///
/// Returns `None` when the path is not an official-root alias (including the
/// existing namespaced paths, which are passed through unchanged by callers).
pub fn canonical_official_open_api_path(path: &str) -> Option<String> {
    // Official OpenAI-compatible base paths of specific vendors.
    if let Some(rewritten) = prefixed(path, "/compatible-mode/v1", "/v1") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/openai/v1", "/v1") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/v1beta/openai", "/v1") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(
        path,
        "/api/paas/v4/chat/completions",
        "/v1/chat/completions",
    ) {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/api/paas/v4/embeddings", "/v1/embeddings") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/api/v3/chat/completions", "/v1/chat/completions") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/api/v3/responses", "/v1/responses") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/v2/chat/completions", "/v1/chat/completions") {
        return Some(rewritten);
    }

    // Anthropic Messages at the official root, plus the official
    // Anthropic-compatible base paths other vendors publish.
    if let Some(rewritten) = prefixed(path, "/v1/messages", "/anthropic/v1/messages") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/v1/claude-code", "/anthropic/v1/claude-code") {
        return Some(rewritten);
    }
    for prefix in [
        "/apps/anthropic",
        "/api/anthropic",
        "/step_plan",
        "/api/compatible",
    ] {
        if let Some(rewritten) = prefixed(path, prefix, "/anthropic") {
            return Some(rewritten);
        }
    }

    // Google Gemini native API (including uploads and cached contents).
    if let Some(rewritten) = prefixed(path, "/v1beta", "/google/v1beta") {
        return Some(rewritten);
    }
    if let Some(rewritten) = prefixed(path, "/upload/v1beta", "/google/upload/v1beta") {
        return Some(rewritten);
    }

    // Vendor-native media roots that do not collide with another vendor.
    for (prefix, replacement) in [
        ("/ent/v2", "/vidu/ent/v2"),
        ("/dream-machine/v1", "/luma_ai/dream-machine/v1"),
        ("/openapi/v2", "/pixverse/openapi/v2"),
        ("/v2beta", "/stability_ai/v2beta"),
        ("/api/v1/services", "/alibaba/api/v1/services"),
        ("/api/v1/tasks", "/alibaba/api/v1/tasks"),
        ("/v1/t2a_v2", "/minimax/v1/t2a_v2"),
        ("/v1/music_generation", "/minimax/v1/music_generation"),
        ("/v1/image_generation", "/minimax/v1/image_generation"),
        ("/v1/video_generation", "/minimax/v1/video_generation"),
        (
            "/v1/query/video_generation",
            "/minimax/v1/query/video_generation",
        ),
        ("/v1/files/retrieve", "/minimax/v1/files/retrieve"),
        ("/v1/videos/text2video", "/kling/v1/videos/text2video"),
        ("/v1/videos/image2video", "/kling/v1/videos/image2video"),
        ("/v1/videos/avatar", "/kling/v1/videos/avatar"),
        (
            "/v1/videos/motion-control",
            "/kling/v1/videos/motion-control",
        ),
        ("/v1/audio/text-to-audio", "/kling/v1/audio/text-to-audio"),
        ("/v1/audio/video-to-audio", "/kling/v1/audio/video-to-audio"),
        ("/motion-control", "/kling/motion-control"),
        ("/text-to-video", "/kling/text-to-video"),
        ("/v1/text-to-speech", "/elevenlabs/v1/text-to-speech"),
        ("/v1/voices/add", "/elevenlabs/v1/voices/add"),
        ("/v1/sound-generation", "/elevenlabs/v1/sound-generation"),
        ("/v1/get_result", "/black_forest_labs/v1/get_result"),
        ("/v1/text_to_image", "/runway/v1/text_to_image"),
        ("/v1/image_to_video", "/runway/v1/image_to_video"),
        ("/v1/text_to_video", "/runway/v1/text_to_video"),
        ("/v1/song", "/mureka/v1/song"),
        ("/v1/systemone", "/typesafe/v1/systemone"),
        ("/api/paas/v4", "/zhipu/api/paas/v4"),
        (
            "/api/v3/tts/unidirectional",
            "/bytedance/api/v3/tts/unidirectional",
        ),
        ("/api/v3/audio/speech", "/volcengine/api/v3/audio/speech"),
    ] {
        if let Some(rewritten) = prefixed(path, prefix, replacement) {
            return Some(rewritten);
        }
    }
    // BFL publishes one endpoint per model id (`/v1/flux-<suffix>`); the dash
    // is part of the literal prefix rather than a path separator.
    if path.starts_with("/v1/flux-") {
        return Some(format!("/black_forest_labs{path}"));
    }
    // Kling's image-task poll lives one segment below the image-generation
    // create path. The create path itself is shared with OpenAI and must stay
    // on the model-vendor resolver, so only the deeper path is unambiguous.
    if let Some(rest) = path.strip_prefix("/v1/images/generations/") {
        return Some(format!("/kling/v1/images/generations/{rest}"));
    }

    None
}

/// Representative canonical path for official paths that several vendors share.
///
/// This is used only for capability/protocol lookup; the actual request keeps
/// its original path so [`crate::official_open_api_paths`] consumers can apply
/// model-aware disambiguation.
pub fn representative_official_open_api_path(path: &str) -> Option<String> {
    // These official paths are already published under the OpenAI surface and
    // therefore already resolve their capability without an alias.
    if path == "/v1/images/generations"
        || path == "/v1/audio/speech"
        || path == "/v1/chat/completions"
        || path == "/v1/models"
    {
        return None;
    }
    if path == "/anthropic/v1/claude-code" || path.starts_with("/anthropic/v1/claude-code/") {
        return Some("/anthropic/v1/messages".to_owned());
    }
    if let Some(prefix) = path.strip_suffix(":predictLongRunning") {
        return Some(format!("{prefix}:generateVideos"));
    }
    if let Some(prefix) = path.strip_suffix(":predictlongrunning") {
        return Some(format!("{prefix}:generateVideos"));
    }
    if let Some(prefix) = path.strip_suffix(":predict") {
        return Some(format!("{prefix}:generateImages"));
    }
    if let Some(rest) = path.strip_prefix("/kling/v1/images/generations/") {
        if !rest.is_empty() {
            return Some("/kling/v1/tasks/{task_id}".to_owned());
        }
    }
    if path.starts_with("/v1/images/")
        && !path.starts_with("/v1/images/generations")
        && !path.starts_with("/v1/images/edits")
        && !path.starts_with("/v1/images/variations")
    {
        // xAI's image request poll is `/v1/images/{request_id}`; OpenAI has
        // no published GET operation with that shape.
        return Some(format!("/xai{path}"));
    }
    for (prefix, replacement) in [
        (
            "/alibaba/api/v1/services/aigc/multimodal-generation",
            "/alibaba/api/v1/services/audio/tts/SpeechSynthesizer",
        ),
        (
            "/luma_ai/dream-machine/v1/generations/video",
            "/luma_ai/dream-machine/v1/generations",
        ),
        ("/kling/motion-control", "/kling/v1/videos/motion-control"),
        ("/kling/text-to-video", "/kling/v1/videos/generations"),
    ] {
        if prefix_match(path, prefix).is_some() {
            return Some(replacement.to_owned());
        }
    }
    if let Some(rest) = prefix_match(path, "/v1/music/generations") {
        if rest.is_empty() {
            return Some("/minimax/v1/music_generation".to_owned());
        }
        return Some(format!("/suno/v1/music/generations{rest}"));
    }
    for (prefix, replacement) in [
        ("/google/upload/v1beta", "/google/v1beta"),
        ("/v1/videos/generations", "/xai/v1/videos/generations"),
        ("/v1/music", "/elevenlabs/v1/music"),
        ("/v1/tasks", "/runway/v1/tasks"),
        (
            "/api/v3/images/generations",
            "/volcengine/api/v3/images/generations",
        ),
        (
            "/api/v3/contents/generations/tasks",
            "/volcengine/api/v3/contents/generations/tasks",
        ),
        // Canonical vendor paths that the generated contract still publishes
        // through a compatibility alias. They only need a capability family.
        (
            "/kling/v1/videos/text2video",
            "/kling/v1/videos/generations",
        ),
        (
            "/kling/v1/videos/image2video",
            "/kling/v1/videos/generations",
        ),
        (
            "/minimax/v1/music/generations",
            "/minimax/v1/music_generation",
        ),
        (
            "/minimax/v1/images/generations",
            "/minimax/v1/image_generation",
        ),
        ("/responses", "/v1/responses"),
    ] {
        if let Some(rewritten) = prefixed(path, prefix, replacement) {
            return Some(rewritten);
        }
    }
    None
}

/// Maps a catalog vendor code to the router's surface vendor code for the
/// shared official paths. Catalog names companies (`kuaishou`, `google`),
/// while the router names the media surface (`kling`, `google`).
pub fn official_route_vendor_for_catalog_vendor(vendor: &str) -> Option<&'static str> {
    match vendor.trim() {
        "kuaishou" | "kling" => Some("kling"),
        "gemini" | "google" | "nano_banana" => Some("google"),
        "xai" => Some("xai"),
        "xiaomi" => Some("xiaomi"),
        "jimeng" => Some("jimeng"),
        "elevenlabs" => Some("elevenlabs"),
        "suno" => Some("suno"),
        "minimax" => Some("minimax"),
        "runway" | "runwayml" => Some("runway"),
        "volcengine" => Some("volcengine"),
        "bytedance" => Some("bytedance"),
        "openai" => Some("openai"),
        _ => None,
    }
}

/// Resolves a shared official path using the catalog vendors resolved for the
/// request model. The request itself keeps its original path; only the
/// classification path is namespaced.
pub fn official_colliding_open_api_path(path: &str, route_vendors: &[&str]) -> Option<String> {
    let has_vendor = |vendor: &str| route_vendors.iter().any(|value| *value == vendor);

    if path == "/v1/images/generations" {
        for vendor in ["kling", "xai", "jimeng", "minimax"] {
            if has_vendor(vendor) {
                return Some(format!("/{vendor}{path}"));
            }
        }
        return None;
    }
    if path.starts_with("/v1/videos/generations") {
        for vendor in ["xai", "xiaomi", "jimeng"] {
            if has_vendor(vendor) {
                return Some(format!("/{vendor}{path}"));
            }
        }
        return None;
    }
    if path.starts_with("/v1/images/") {
        if has_vendor("xai") {
            return Some(format!("/xai{path}"));
        }
        return None;
    }
    if path.starts_with("/v1/videos/") {
        // xAI's image/video edit and poll routes overlap OpenAI's video
        // surface. The request model/sticky binding selects xAI; OpenAI keeps
        // its own classifier path when xAI is absent.
        if has_vendor("xai") {
            return Some(format!("/xai{path}"));
        }
        return None;
    }
    if path == "/v1/music" {
        for vendor in ["elevenlabs", "suno"] {
            if has_vendor(vendor) {
                return Some(format!("/{vendor}{path}"));
            }
        }
        return None;
    }
    if path.starts_with("/v1/music/generations") {
        for vendor in ["minimax", "suno"] {
            if has_vendor(vendor) {
                return Some(format!("/{vendor}{path}"));
            }
        }
        if path != "/v1/music/generations" {
            // Suno task polling has no model in the request.
            return Some(format!("/suno{path}"));
        }
        return None;
    }
    if path.starts_with("/api/v3/") {
        // Ark's `/api/v3/...` is shared by the Volcengine and ByteDance
        // surfaces. The catalog publishes the models under `bytedance`; a
        // caller explicitly carrying a volcengine account still selects that
        // surface when it is the only matching vendor.
        if has_vendor("volcengine") && !has_vendor("bytedance") {
            return Some(format!("/volcengine{path}"));
        }
        if has_vendor("bytedance") {
            return Some(format!("/bytedance{path}"));
        }
        // Task polls carry no model; the caller's sticky binding resolves the
        // creating supplier before this fallback runs.
        return None;
    }
    if path.starts_with("/v1/tasks/") {
        for vendor in ["runway", "jimeng"] {
            if has_vendor(vendor) {
                return Some(format!("/{vendor}{path}"));
            }
        }
        return None;
    }
    if path == "/responses" {
        return Some("/v1/responses".to_owned());
    }
    None
}

/// Whether `path` is an official-root open-api path (not an existing namespaced
/// compatibility path). Used by the assembly dispatcher, which otherwise only
/// accepts routes present in the published manifest.
pub fn is_official_root_open_api_path(path: &str) -> bool {
    if path == "/v1" || path.starts_with("/v1/") {
        return true;
    }
    canonical_official_open_api_path(path).is_some()
        || representative_official_open_api_path(path).is_some()
        || OFFICIAL_OPEN_API_ROOT_PREFIXES
            .iter()
            .any(|prefix| prefix_match(path, prefix).is_some())
}

/// Whether `path` is any path this module knows how to route, including the
/// existing namespaced compatibility paths. Used for surface classification.
pub fn is_known_open_api_alias(path: &str) -> bool {
    is_official_root_open_api_path(path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn official_anthropic_root_keeps_deepseek_compatibility_prefix() {
        assert_eq!(
            canonical_official_open_api_path("/v1/messages").as_deref(),
            Some("/anthropic/v1/messages")
        );
        // DeepSeek/Moonshot/Zhipu official Anthropic-compatible bases stay as-is.
        assert_eq!(
            canonical_official_open_api_path("/anthropic/v1/messages"),
            None
        );
        assert_eq!(
            canonical_official_open_api_path("/api/anthropic/v1/messages").as_deref(),
            Some("/anthropic/v1/messages")
        );
        assert_eq!(
            canonical_official_open_api_path("/apps/anthropic/v1/messages").as_deref(),
            Some("/anthropic/v1/messages")
        );
        assert_eq!(
            canonical_official_open_api_path("/step_plan/v1/messages").as_deref(),
            Some("/anthropic/v1/messages")
        );
    }

    #[test]
    fn official_google_and_openai_compatible_bases_rewrite_to_published_paths() {
        assert_eq!(
            canonical_official_open_api_path("/v1beta/models/gemini-2.5-pro:generateContent")
                .as_deref(),
            Some("/google/v1beta/models/gemini-2.5-pro:generateContent")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1beta/openai/chat/completions").as_deref(),
            Some("/v1/chat/completions")
        );
        assert_eq!(
            canonical_official_open_api_path("/compatible-mode/v1/chat/completions").as_deref(),
            Some("/v1/chat/completions")
        );
        assert_eq!(
            canonical_official_open_api_path("/api/paas/v4/chat/completions").as_deref(),
            Some("/v1/chat/completions")
        );
        assert_eq!(
            canonical_official_open_api_path("/api/v3/chat/completions").as_deref(),
            Some("/v1/chat/completions")
        );
    }

    #[test]
    fn official_media_roots_rewrite_to_vendor_namespaces() {
        assert_eq!(
            canonical_official_open_api_path("/ent/v2/text2video").as_deref(),
            Some("/vidu/ent/v2/text2video")
        );
        assert_eq!(
            canonical_official_open_api_path("/dream-machine/v1/generations").as_deref(),
            Some("/luma_ai/dream-machine/v1/generations")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/videos/text2video").as_deref(),
            Some("/kling/v1/videos/text2video")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/t2a_v2").as_deref(),
            Some("/minimax/v1/t2a_v2")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/flux-2-pro").as_deref(),
            Some("/black_forest_labs/v1/flux-2-pro")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/systemone").as_deref(),
            Some("/typesafe/v1/systemone")
        );
        assert_eq!(
            canonical_official_open_api_path("/motion-control/kling-2.6").as_deref(),
            Some("/kling/motion-control/kling-2.6")
        );
        assert_eq!(
            canonical_official_open_api_path("/text-to-video/kling-3.0").as_deref(),
            Some("/kling/text-to-video/kling-3.0")
        );
        assert_eq!(
            canonical_official_open_api_path(
                "/api/v1/services/aigc/multimodal-generation/generation"
            )
            .as_deref(),
            Some("/alibaba/api/v1/services/aigc/multimodal-generation/generation")
        );
        assert_eq!(
            canonical_official_open_api_path("/upload/v1beta/files").as_deref(),
            Some("/google/upload/v1beta/files")
        );
        assert_eq!(
            representative_official_open_api_path("/google/upload/v1beta/files").as_deref(),
            Some("/google/v1beta/files")
        );
    }

    #[test]
    fn official_kling_task_poll_paths_resolve_to_the_vendor_surface() {
        assert_eq!(
            canonical_official_open_api_path("/v1/images/generations/task-1").as_deref(),
            Some("/kling/v1/images/generations/task-1")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/videos/text2video/task-1").as_deref(),
            Some("/kling/v1/videos/text2video/task-1")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/videos/image2video/task-1").as_deref(),
            Some("/kling/v1/videos/image2video/task-1")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/videos/avatar/image2video/task-1").as_deref(),
            Some("/kling/v1/videos/avatar/image2video/task-1")
        );
        assert_eq!(
            canonical_official_open_api_path("/v1/videos/motion-control/task-1").as_deref(),
            Some("/kling/v1/videos/motion-control/task-1")
        );
        assert_eq!(
            representative_official_open_api_path("/kling/v1/images/generations/task-1").as_deref(),
            Some("/kling/v1/tasks/{task_id}")
        );
        assert_eq!(
            representative_official_open_api_path("/kling/v1/videos/text2video/task-1").as_deref(),
            Some("/kling/v1/videos/generations/task-1")
        );
    }

    #[test]
    fn colliding_official_paths_have_a_capability_representative_only() {
        assert_eq!(
            canonical_official_open_api_path("/v1/videos/generations"),
            None
        );
        assert_eq!(
            representative_official_open_api_path("/v1/videos/generations").as_deref(),
            Some("/xai/v1/videos/generations")
        );
        assert_eq!(
            representative_official_open_api_path("/api/v3/images/generations").as_deref(),
            Some("/volcengine/api/v3/images/generations")
        );
        assert_eq!(
            representative_official_open_api_path("/v1/music/generations").as_deref(),
            Some("/minimax/v1/music_generation")
        );
        assert_eq!(
            representative_official_open_api_path("/kling/v1/videos/text2video").as_deref(),
            Some("/kling/v1/videos/generations")
        );
        assert_eq!(
            representative_official_open_api_path("/anthropic/v1/claude-code/sessions").as_deref(),
            Some("/anthropic/v1/messages")
        );
        assert_eq!(
            representative_official_open_api_path("/v1/music/generations/task-1").as_deref(),
            Some("/suno/v1/music/generations/task-1")
        );
        assert_eq!(
            representative_official_open_api_path(
                "/google/v1beta/models/gemini-3-pro-image:predict",
            )
            .as_deref(),
            Some("/google/v1beta/models/gemini-3-pro-image:generateImages")
        );
        assert_eq!(
            representative_official_open_api_path(
                "/google/v1beta/models/veo-3.1-generate-preview:predictLongRunning",
            )
            .as_deref(),
            Some("/google/v1beta/models/veo-3.1-generate-preview:generateVideos")
        );
        assert_eq!(
            representative_official_open_api_path(
                "/alibaba/api/v1/services/aigc/multimodal-generation/generation",
            )
            .as_deref(),
            Some("/alibaba/api/v1/services/audio/tts/SpeechSynthesizer")
        );
    }

    #[test]
    fn official_root_detection_does_not_claim_the_legacy_namespaces() {
        for path in [
            "/v1/messages",
            "/v1beta/models/gemini-2.5-pro:generateContent",
            "/ent/v2/text2video",
            "/api/paas/v4/chat/completions",
            "/compatible-mode/v1/chat/completions",
            "/step_plan/v1/messages",
        ] {
            assert!(is_official_root_open_api_path(path), "{path}");
        }
        for path in [
            "/anthropic/v1/messages",
            "/google/v1beta/models/gemini-2.5-pro:generateContent",
            "/kling/v1/videos/generations",
        ] {
            assert!(!is_official_root_open_api_path(path), "{path}");
        }
    }

    #[test]
    fn existing_namespaced_paths_are_not_rewritten() {
        for path in [
            "/anthropic/v1/messages",
            "/google/v1beta/models/gemini-2.5-pro:generateContent",
            "/kling/v1/videos/generations",
            "/v1/chat/completions",
            "/v1/images/generations",
        ] {
            assert_eq!(canonical_official_open_api_path(path), None, "{path}");
        }
    }

    #[test]
    fn colliding_official_paths_select_the_model_vendor_or_keep_openai_surface() {
        assert_eq!(
            official_colliding_open_api_path("/v1/images/generations", &["kling"]).as_deref(),
            Some("/kling/v1/images/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/images/generations", &["xai"]).as_deref(),
            Some("/xai/v1/images/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/images/generations", &["minimax"]).as_deref(),
            Some("/minimax/v1/images/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/images/generations", &["openai"]),
            None
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/videos/generations", &["xiaomi"]).as_deref(),
            Some("/xiaomi/v1/videos/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/api/v3/images/generations", &["bytedance"])
                .as_deref(),
            Some("/bytedance/api/v3/images/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/api/v3/images/generations", &["volcengine"])
                .as_deref(),
            Some("/volcengine/api/v3/images/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/api/v3/images/generations", &[]),
            None
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/music", &["suno"]).as_deref(),
            Some("/suno/v1/music")
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/music/generations", &["minimax"]).as_deref(),
            Some("/minimax/v1/music/generations")
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/music/generations/task-1", &[]).as_deref(),
            Some("/suno/v1/music/generations/task-1")
        );
    }

    #[test]
    fn catalog_vendor_codes_map_to_the_router_surface() {
        assert_eq!(
            official_route_vendor_for_catalog_vendor("kuaishou"),
            Some("kling")
        );
        assert_eq!(
            official_route_vendor_for_catalog_vendor("gemini"),
            Some("google")
        );
        assert_eq!(
            official_route_vendor_for_catalog_vendor("nano_banana"),
            Some("google")
        );
        assert_eq!(
            official_route_vendor_for_catalog_vendor("bytedance"),
            Some("bytedance")
        );
        assert_eq!(official_route_vendor_for_catalog_vendor("unknown"), None);
    }

    #[test]
    fn xai_official_edit_and_poll_paths_are_resolved_without_stealing_openai_paths() {
        for path in [
            "/v1/images/edits",
            "/v1/videos/edits",
            "/v1/videos/extensions",
            "/v1/videos/request-1",
            "/v1/images/request-1",
        ] {
            assert_eq!(
                official_colliding_open_api_path(path, &["xai"]).as_deref(),
                Some(format!("/xai{path}").as_str()),
                "{path}"
            );
        }
        assert_eq!(
            official_colliding_open_api_path("/v1/videos/edits", &["openai"]),
            None
        );
        assert_eq!(
            official_colliding_open_api_path("/v1/images/edits", &["openai"]),
            None
        );
        assert_eq!(
            representative_official_open_api_path("/v1/images/request-1").as_deref(),
            Some("/xai/v1/images/request-1")
        );
        assert_eq!(
            representative_official_open_api_path("/v1/images/edits"),
            None
        );
        assert_eq!(
            representative_official_open_api_path("/v1/videos/request-1"),
            None
        );
    }
}
