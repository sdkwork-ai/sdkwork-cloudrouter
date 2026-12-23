use super::classification::normalize_key;
use super::{
    BillingMode, BillingQuantitySource, BillingResultGate, InvocationBilling,
    InvocationClassification, InvocationClassificationRequest, InvocationError,
    InvocationErrorKind, InvocationResource, InvocationResourceClassifier, InvocationRouting,
    InvocationSurface, ResourceType, RouteKind, StickyRouting,
};
use crate::application::find_builtin_ai_route;
use crate::domain::{
    AiRouteFailureStrategy, AiRouteModelRequirement, AiRouteStrategy, BillingMeter,
    RoutingCapability,
};

#[derive(Debug, Clone, Default)]
pub struct ProviderNativeResourceClassifier;

impl InvocationResourceClassifier for ProviderNativeResourceClassifier {
    fn classify(
        &self,
        request: &InvocationClassificationRequest,
    ) -> Result<InvocationClassification, InvocationError> {
        let supplier_code = request
            .supplier_code
            .as_deref()
            .and_then(normalize_supplier_code)
            .ok_or_else(|| {
                InvocationError::new(
                    InvocationErrorKind::ResourceClassification,
                    "provider-native classification requires supplier_code",
                )
            })?;
        let spec = classify_provider_native_spec(&supplier_code, request);
        let resource = InvocationResource {
            surface: InvocationSurface::ProviderNative,
            provider_family: request.provider_family.clone(),
            supplier_code: Some(supplier_code),
            route_key: spec.route_key.clone(),
            api_code: spec.api_code.clone(),
            endpoint_key: Some(spec.endpoint_key.clone()),
            operation_id: request.operation_id.clone(),
            resource_type: ResourceType::ProviderNativeApi,
            resource_id: None,
            parent_resource_type: None,
            parent_resource_id: None,
            capability: request.capability.unwrap_or(spec.capability),
            model_requirement: spec.model_requirement,
            route_kind: spec.route_kind,
            requested_model: spec.requested_model.clone(),
            requested_model_catalog_key: spec.requested_model_catalog_key.clone(),
            resolved_vendor_codes: Vec::new(),
            provider_native_model: spec.provider_native_model.clone(),
        };
        let billing = external_usage_line_billing(spec.meter.clone());
        let mut routing = InvocationRouting::new(spec.strategy, spec.sticky.clone());
        routing.failure_strategy = spec.failure_strategy;
        Ok(InvocationClassification::new(resource, billing, routing))
    }
}

#[derive(Debug, Clone)]
struct ProviderNativeRouteSpec {
    route_key: String,
    api_code: String,
    endpoint_key: String,
    capability: RoutingCapability,
    meter: Option<BillingMeter>,
    model_requirement: AiRouteModelRequirement,
    strategy: AiRouteStrategy,
    failure_strategy: AiRouteFailureStrategy,
    sticky: Option<StickyRouting>,
    requested_model: Option<String>,
    requested_model_catalog_key: Option<String>,
    provider_native_model: Option<String>,
    /// 内建路由的类型标记由 taxonomy 的 `model_requirement` 推导：
    /// `Required`（anthropic.messages / gemini.* 等模型类路由）保持 `None`，
    /// 交由统一推导（`RouteKind::of`，在模型提取后执行）与资源管理持久化
    /// 标记决定；`Optional`/`Ignored` 及未知回退路径维持 API 资源类。
    route_kind: Option<RouteKind>,
}

fn route_kind_for_model_requirement(
    model_requirement: AiRouteModelRequirement,
) -> Option<RouteKind> {
    match model_requirement {
        AiRouteModelRequirement::Required => None,
        AiRouteModelRequirement::Optional | AiRouteModelRequirement::Ignored => {
            Some(RouteKind::Api)
        }
    }
}

fn classify_provider_native_spec(
    supplier_code: &str,
    request: &InvocationClassificationRequest,
) -> ProviderNativeRouteSpec {
    if let Some(api_code) =
        provider_native_api_code_from_standard_path(supplier_code, &request.path)
    {
        if let Some(route) = find_builtin_ai_route(&api_code) {
            // The model lives in the provider-native path
            // (`/v1beta/models/{model}:action`), but the inbound path often
            // carries the vendor namespace (`/google/v1beta/...`). Normalize
            // before extracting, otherwise the route has no requested model
            // and pricing falls back to the non-catalog route key.
            let normalized_path = normalize_provider_api_path(
                supplier_code,
                &normalize_provider_match_key(supplier_code),
                &request.path,
            );
            let provider_native_model = provider_native_model_from_standard_path(&normalized_path)
                .or_else(|| provider_native_model_from_standard_path(&request.path));
            return ProviderNativeRouteSpec {
                route_key: route.route_key.to_owned(),
                api_code: route.api_code.to_owned(),
                endpoint_key: request
                    .endpoint_key
                    .as_deref()
                    .and_then(normalize_endpoint_key)
                    .unwrap_or_else(|| route.api_code.to_owned()),
                capability: route.capability,
                meter: Some(route.billing_meter.clone()),
                model_requirement: route.model_requirement,
                strategy: route.route_strategy,
                failure_strategy: route.failure_strategy,
                sticky: builtin_route_sticky(
                    route,
                    &normalized_path,
                    &request.path,
                    request.query.as_deref(),
                ),
                requested_model: provider_native_model.clone(),
                requested_model_catalog_key: provider_native_model
                    .as_ref()
                    .map(|model| canonical_provider_native_catalog_key(supplier_code, model)),
                provider_native_model,
                route_kind: route_kind_for_model_requirement(route.model_requirement),
            };
        }
    }

    let endpoint_key = request
        .endpoint_key
        .as_deref()
        .and_then(normalize_endpoint_key)
        .unwrap_or_else(|| infer_endpoint_key(&request.path));
    let route_key = fallback_route_key(supplier_code, &endpoint_key);
    let builtin = find_builtin_ai_route(&route_key);
    ProviderNativeRouteSpec {
        route_key: builtin
            .map(|route| route.route_key.to_owned())
            .unwrap_or_else(|| route_key.clone()),
        api_code: builtin
            .map(|route| route.api_code.to_owned())
            .unwrap_or_else(|| route_key.clone()),
        endpoint_key: builtin
            .map(|route| route.api_code.to_owned())
            .unwrap_or(endpoint_key),
        capability: builtin
            .map(|route| route.capability)
            .or(request.capability)
            .unwrap_or(RoutingCapability::Network),
        meter: builtin.map(|route| route.billing_meter.clone()),
        model_requirement: builtin
            .map(|route| route.model_requirement)
            .unwrap_or(AiRouteModelRequirement::Optional),
        strategy: builtin
            .map(|route| route.route_strategy)
            .unwrap_or(AiRouteStrategy::StatelessFailClosed),
        failure_strategy: builtin
            .map(|route| route.failure_strategy)
            .unwrap_or(AiRouteFailureStrategy::FailClosed),
        sticky: builtin.and_then(|route| {
            route
                .sticky_object_type
                .map(|object_type| StickyRouting::create(object_type))
        }),
        requested_model: None,
        requested_model_catalog_key: None,
        provider_native_model: None,
        // 未知回退路径 fail-closed：保持 API 资源类直通，不参与模型路由。
        route_kind: Some(RouteKind::Api),
    }
}

/// Sticky routing declared by a builtin taxonomy entry.
///
/// Create routes (`media_task`) pin the object they just produced. Poll routes
/// (`task_poll`) look up the shared `task` alias binding by the task id carried
/// in the request path; if the path carries no id the poll simply routes like
/// any other account request.
fn builtin_route_sticky(
    route: &crate::application::ai_route_taxonomy::AiRouteTaxonomyEntry,
    normalized_path: &str,
    raw_path: &str,
    query: Option<&str>,
) -> Option<StickyRouting> {
    let object_type = route.sticky_object_type?;
    match route.route_strategy {
        AiRouteStrategy::LookupSticky => {
            task_poll_object_id(route.api_code, normalized_path, raw_path, query)
                .map(|object_id| StickyRouting::lookup(object_type, object_id))
        }
        _ => Some(StickyRouting::create(object_type)),
    }
}

/// Extracts the task id a poll path addresses.
///
/// Most vendor poll paths end in the task id (`/v1/tasks/{task_id}`); Vidu's
/// shared creation read carries it before `/creations`; and a Gemini long-
/// running-operation poll carries the full relative operation name
/// (`models/{model}/operations/{id}`) after the `/v1beta/` prefix, which is
/// exactly the `name` the create response returns and the sticky key stored.
fn task_poll_object_id(
    api_code: &str,
    normalized_path: &str,
    raw_path: &str,
    query: Option<&str>,
) -> Option<String> {
    let path = normalized_path.trim();
    if api_code == "elevenlabs.text_to_speech" {
        // Voice ids are case-sensitive; read the id from the raw un-normalized
        // path (`/v1/text-to-speech/{voice_id}`).
        let raw = raw_path.trim();
        let lower = raw.to_ascii_lowercase();
        let marker = "/text-to-speech/";
        let index = lower.find(marker)?;
        let rest = &raw[index + marker.len()..];
        let voice_id = rest.split(['/', '?']).next().unwrap_or_default().trim();
        return (!voice_id.is_empty()).then(|| voice_id.to_owned());
    }
    if api_code == "gemini.video_task_query" {
        return path
            .strip_prefix("/v1beta/")
            .map(|value| value.trim_matches('/'))
            .filter(|value| !value.is_empty())
            .map(str::to_owned);
    }
    // Some vendors carry the task id in the query string instead of the path:
    // Black Forest Labs `/v1/get_result?id=...` and MiniMax
    // `/v1/query/video_generation?task_id=...`.
    if api_code == "black_forest_labs.task_query" {
        return query_parameter(query, "id");
    }
    if api_code == "minimax.video_generation_task_query" {
        return query_parameter(query, "task_id");
    }
    // MiniMax's two-step result read: the task query answers a `file_id`, and
    // `/v1/files/retrieve?file_id=` must reach the account that owns that file.
    if api_code == "minimax.video_file_retrieve" {
        return query_parameter(query, "file_id");
    }
    let mut segments = path
        .trim_matches('/')
        .split('/')
        .filter(|segment| !segment.is_empty());
    let last = segments.next_back()?;
    let object_id = if last.eq_ignore_ascii_case("creations") {
        segments.next_back()?
    } else {
        last
    };
    (!object_id.is_empty()).then(|| object_id.to_owned())
}

/// Reads one query-string parameter, percent-decoding its value.
fn query_parameter(query: Option<&str>, name: &str) -> Option<String> {
    let query = query?;
    for pair in query.split('&') {
        let (key, raw) = pair.split_once('=').unwrap_or((pair, ""));
        if key != name {
            continue;
        }
        let value = percent_decode_query(raw);
        let value = value.trim();
        if !value.is_empty() {
            return Some(value.to_owned());
        }
    }
    None
}

fn percent_decode_query(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        match bytes[index] {
            b'+' => {
                decoded.push(b' ');
                index += 1;
            }
            b'%' if index + 2 < bytes.len() => {
                let high = (bytes[index + 1] as char).to_digit(16);
                let low = (bytes[index + 2] as char).to_digit(16);
                if let (Some(high), Some(low)) = (high, low) {
                    decoded.push(((high << 4) | low) as u8);
                    index += 3;
                } else {
                    decoded.push(b'%');
                    index += 1;
                }
            }
            byte => {
                decoded.push(byte);
                index += 1;
            }
        }
    }
    String::from_utf8_lossy(&decoded).to_string()
}

fn external_usage_line_billing(meter: Option<BillingMeter>) -> InvocationBilling {
    InvocationBilling {
        mode: BillingMode::ExternalUsageLine,
        meter,
        quantity_source: BillingQuantitySource::AdapterUsageLines,
        pricing_required: true,
        settlement_required: true,
        result_gate: BillingResultGate::Any,
    }
}

/// Maps a provider-native inbound path to its catalogued `api_code`.
///
/// Kling publishes two path families for the same abilities and the open-api
/// contract declares both, so both must classify: the Kling-native names
/// (`/v1/videos/text2video`, `/v1/videos/image2video`) that callers speaking
/// Kling's own protocol use verbatim, and the RESTful names the gateway
/// advertises in `generated_open_http_route_manifest`
/// (`/v1/videos/generations`, `/v1/videos/generations/{task_id}`). Only the
/// native names used to be recognised, so the published
/// `POST /kling/v1/videos/generations` fell through to the catch-all `None`
/// arm and failed closed with 50201 "no upstream account routes are
/// configured" even though the account, credential, group membership and
/// resource grant were all present.
///
/// Volcengine has the mirror-image problem: the contract publishes Ark's own
/// paths (`/api/v3/contents/generations/tasks`, `/api/v3/images/generations`)
/// — which are what the seeded account actually serves, its base URL being
/// `https://ark.cn-beijing.volces.com` — while only the OpenAI-shaped
/// `/v1/videos/generations` and `/v1/images/generations` were recognised. A
/// vendor-native request is relayed verbatim (`provider_request`), so the
/// OpenAI-shaped names reach Ark as 404 while the published Ark names never
/// reach the classifier at all. Both families now classify: the Ark names
/// because they are the correct ones, the OpenAI-shaped names because callers
/// may already speak them.
///
/// Every arm shape here is modelled by
/// `tools/check-cloudrouter-ai-routing-consistency.mjs`, which refuses to pass
/// when it meets a shape it cannot evaluate — an arm the gate cannot read is an
/// arm whose drift nobody notices.
///
/// Sound effects (音效) are per-vendor routes, not one shared code. Kling
/// publishes `POST /v1/audio/text-to-audio` and `POST /v1/audio/video-to-audio`
/// with a `/v1/audio/text-to-audio/{task_id}` poll, and Vidu publishes
/// `/ent/v2/text2audio` and `/ent/v2/timing2audio` whose results are read
/// through the existing `/ent/v2/tasks/{task_id}/creations` door. The earlier
/// single `sfx.sound` code could only name one path family, and the
/// `/v1/sound/generate` arm it carried was never a Kling path at all.
/// `elevenlabs` keeps its own `elevenlabs.sound_generation` classification, and
/// `stability_ai` keeps `stability_ai.audio`, which are the more specific codes
/// and must win.
///
/// Router-side adapter: normalises the supplier code and standard path, then
/// delegates the arms to [`provider_native_api_code_from_normalized_path`],
/// which is the single authority the edge runtime also calls. The gate
/// `tools/check-cloudrouter-ai-routing-consistency.mjs` asserts this delegation
/// (and that no second copy of the table exists), so an arm added to only one
/// side fails the build rather than silently dropping the passthrough.
fn provider_native_api_code_from_standard_path(
    supplier_code: &str,
    standard_path: &str,
) -> Option<String> {
    let provider = normalize_provider_match_key(supplier_code);
    let path = normalize_provider_api_path(supplier_code, provider.as_str(), standard_path);
    provider_native_api_code_from_normalized_path(provider.as_str(), path.as_str())
        .map(str::to_owned)
}

/// The vendor-native `(provider, path) -> api_code` arm table — the single
/// authority both this crate and the edge runtime consult.
///
/// Callers must pass an already-normalized `provider` match key and `path`
/// (see [`provider_native_api_code_from_standard_path`] for the router side and
/// `sdkwork_cloudrouter_edge_runtime::passthrough` for the edge side).
pub fn provider_native_api_code_from_normalized_path(
    provider: &str,
    path: &str,
) -> Option<&'static str> {
    // --- Vendor-native surfaces whose models declare
    // `apiFormat = vendor_native`. Without these arms the catch-all below
    // synthesises `<vendor>.<last.path.segment>` (for example
    // `alibaba.video.synthesis`), which matches no taxonomy route, so the
    // classification carries `meter: None` and the fail-closed pricing
    // preflight refuses the request even though the resource grant, the
    // account and the credential are all present.
    //
    // Only endpoints a `vendor_native` model actually binds to are listed.
    // Each vendor's `openai_compatible` models keep the generic face, so
    // `alibaba` chat / embedding and `zhipu` chat / embedding deliberately stay
    // out. Their *image* endpoints are listed even though the catalog binds
    // their image models to the OpenAI-compatible face, because the open-api
    // contract publishes a native image door for each of them
    // (`POST /alibaba/api/v1/services/aigc/text2image/image-synthesis` and
    // `POST /zhipu/api/paas/v4/images/generations`); without the arm the door
    // would answer `50201 no upstream account routes are configured`.
    //
    // MiniMax publishes four media doors and all four are listed.
    // `POST /v1/image_generation` is synchronous and, like the two image arms
    // above, has no model binding (every MiniMax image model declares
    // `openai_compatible`). `POST /v1/video_generation` submits a Hailuo task,
    // `GET /v1/query/video_generation?task_id=` reads it back, and
    // `GET /v1/files/retrieve?file_id=` turns the returned file id into a
    // download URL — the flow is unusable without the last step, so it is a
    // published door and a classifier entry point of its own.
    //
    // Grok Imagine publishes the OpenAI-shaped
    // `/v1/images/generations` and `/v1/videos/generations`, and its video is
    // asynchronous: `POST` answers a `request_id` that
    // `GET /v1/videos/{request_id}` polls. The literal `xai` arms therefore sit
    // ahead of the two `task_poll_path_matches` arms, which would otherwise also
    // swallow the generation paths. The full official media surface is listed
    // one arm per published path: image generation, image edit, the deferred
    // image poll (`deferred: true`), video generation, video edit, video
    // extension, and the video poll.
    //
    // Every comparison here happens against a lower-cased path
    // (`normalize_standard_api_path`); the upstream request is built from the
    // original URI, so a vendor's case-sensitive segment survives the hop. The
    // Alibaba arm is spelled `speechsynthesizer` for that reason while the
    // published door keeps DashScope's `SpeechSynthesizer`.
    //
    // The eleven `<vendor>.anthropic_messages` arms are the Anthropic Messages
    // protocol as served by vendors other than Anthropic. Each of them publishes
    // an Anthropic-compatible endpoint under its own base URL
    // (`protocolBaseUrls.anthropic_messages` in the catalog), and the gateway
    // serves them all through the `/anthropic/` namespace — so
    // `normalize_provider_api_path` has already stripped that prefix and every
    // one of them arrives here as `/v1/messages`. Without an arm the catch-all
    // synthesises `<vendor>.messages`, which names no taxonomy route, so the
    // classification carries `meter: None` and the fail-closed pricing preflight
    // rejects the request even though the account, the credential, the grant and
    // the group membership all exist.
    //
    // This arm table is the single authority: the edge runtime
    // (`crates/sdkwork-cloudrouter-edge-runtime/src/passthrough.rs`) delegates
    // here rather than keeping a copy, and the gate
    // `tools/check-cloudrouter-ai-routing-consistency.mjs` asserts that.
    //
    // `jimeng` and `bytedance` are two different ByteDance surfaces and must not
    // be aliased together. `jimeng` is the standalone consumer host
    // (`jimeng.jianying.com`, `/v1/...`); `bytedance` is the catalog surface,
    // which is Volcengine Ark (`ark.cn-beijing.volces.com/api/v3`), whose
    // `doubao-seedance-*` / `doubao-seedream-*` families live under
    // `/api/v3/...`. Folding them — as the old `"bytedance" | "jimeng"`
    // descriptor arm did — left every seedance model carrying a `jimeng.*` api
    // code while the request dialled an Ark path. Without the `bytedance` arms
    // the catch-all would synthesise `bytedance.tasks`, which names no taxonomy
    // route, so the classification would carry `meter: None` and the
    // fail-closed pricing preflight would reject every seedance request.
    //
    // `black_forest_labs` carries one exact-video arm ahead of its `flux-`
    // prefix arm: FLUX 3 video submits to its own per-model endpoint
    // (`POST /v1/flux-3-video` per docs.bfl.ml), and the prefix arm would
    // otherwise classify that video submit as an image generation. The image
    // surface keeps the prefix arm (`/v1/flux-{model}`) because FLUX ships one
    // endpoint per image model.
    let api_code = match provider {
        "anthropic" if path == "/v1/claude-code/sessions" => "anthropic.claude_code",
        "anthropic" if path == "/v1/messages" => "anthropic.messages",
        "anthropic" if path == "/v1/files" => "anthropic.files",
        "anthropic" if path.starts_with("/v1/files/") => "anthropic.files",
        "anthropic" if path == "/v1/messages/batches" => "anthropic.message_batches",
        "anthropic" if path.starts_with("/v1/messages/batches/") => "anthropic.message_batches",
        "anthropic" if path == "/v1/messages/count_tokens" => "anthropic.count_tokens",
        "alibaba" if path == "/v1/messages" => "alibaba.anthropic_messages",
        "baidu" if path == "/v1/messages" => "baidu.anthropic_messages",
        "bytedance" if path == "/v1/messages" => "bytedance.anthropic_messages",
        "deepseek" if path == "/v1/messages" => "deepseek.anthropic_messages",
        "meituan" if path == "/v1/messages" => "meituan.anthropic_messages",
        "minimax" if path == "/v1/messages" => "minimax.anthropic_messages",
        "moonshot" if path == "/v1/messages" => "moonshot.anthropic_messages",
        "stepfun" if path == "/v1/messages" => "stepfun.anthropic_messages",
        "tencent" if path == "/v1/messages" => "tencent.anthropic_messages",
        "xiaomi" if path == "/v1/messages" => "xiaomi.anthropic_messages",
        "zhipu" if path == "/v1/messages" => "zhipu.anthropic_messages",
        "google" | "gemini" if path == "/v1beta/live/sessions" => "gemini.live",
        "google" | "gemini" if path == "/v1beta/files" => "gemini.files",
        "google" | "gemini" if path.starts_with("/v1beta/files/") => "gemini.files",
        "google" | "gemini" if path == "/upload/v1beta/files" => "gemini.files",
        "google" | "gemini" if path == "/v1beta/cachedcontents" => "gemini.cached_contents",
        "google" | "gemini" if path.starts_with("/v1beta/cachedcontents/") => {
            "gemini.cached_contents"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "counttokens") => {
            "gemini.count_tokens"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "generatecontent") => {
            "gemini.generate_content"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "streamgeneratecontent") => {
            "gemini.stream_generate_content"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "batchembedcontents") => {
            "gemini.batch_embed_contents"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "embedcontent") => {
            "gemini.embed_content"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "predict") => {
            if path.contains("/nano-banana:") {
                "gemini.nano_banana.image_generation"
            } else {
                "gemini.image_generation"
            }
        }
        "google" | "gemini" if gemini_model_action_matches(path, "predictlongrunning") => {
            "gemini.video_generation"
        }
        "google" | "gemini" if gemini_model_action_matches(path, "generateimages") => {
            if path.contains("/nano-banana:") {
                "gemini.nano_banana.image_generation"
            } else {
                "gemini.image_generation"
            }
        }
        "google" | "gemini" if gemini_model_action_matches(path, "generatevideos") => {
            "gemini.video_generation"
        }
        "google" | "gemini" if gemini_operation_poll_matches(path) => "gemini.video_task_query",
        "kling" if path == "/v1/videos/text2video" => "kling.text_to_video",
        "kling" if path == "/v1/videos/generations" => "kling.text_to_video",
        "kling" if path == "/v1/videos/avatar" => "kling.avatar",
        "kling" if path == "/v1/videos/avatar/image2video" => "kling.avatar",
        "kling" if path == "/v1/videos/motion-control" => "kling.motion_control",
        "kling" if path.starts_with("/motion-control/") => "kling.motion_control",
        "kling" if path.starts_with("/text-to-video/") => "kling.text_to_video",
        "kling" if path == "/v1/videos/image2video" => "kling.image_to_video",
        "kling" if path == "/v1/images/generations" => "kling.image_generation",
        "kling" if task_poll_path_matches(path, "v1/tasks") => "kling.task_query",
        "kling" if task_poll_path_matches(path, "v1/videos/generations") => "kling.task_query",
        "kling" if task_poll_path_matches(path, "v1/videos/text2video") => "kling.task_query",
        "kling" if task_poll_path_matches(path, "v1/videos/image2video") => "kling.task_query",
        "kling" if task_poll_path_matches(path, "v1/videos/avatar") => "kling.task_query",
        "kling" if task_poll_path_matches(path, "v1/videos/motion-control") => "kling.task_query",
        "kling" if task_poll_path_matches(path, "v1/images/generations") => "kling.task_query",
        "jimeng" if path == "/v1/images/generations" => "jimeng.image_generation",
        "jimeng" if path == "/v1/videos/generations" => "jimeng.video_generation",
        "jimeng" if task_poll_path_matches(path, "v1/tasks") => "jimeng.task_query",
        "bytedance" if path == "/api/v3/images/generations" => "bytedance.image_generation",
        "bytedance" if path == "/api/v3/contents/generations/tasks" => "bytedance.video_generation",
        "bytedance" if task_poll_path_matches(path, "api/v3/contents/generations/tasks") => {
            "bytedance.task_query"
        }
        "volcengine" if path == "/v1/images/generations" => "volcengine.image_generation",
        "volcengine" if path == "/v1/videos/generations" => "volcengine.video_generation",
        "bytedance" if path == "/api/v3/tts/unidirectional" => "bytedance.speech",
        "volcengine" if path == "/api/v3/audio/speech" => "volcengine.speech",
        "volcengine" if path == "/api/v3/images/generations" => "volcengine.image_generation",
        "volcengine" if path == "/api/v3/contents/generations/tasks" => {
            "volcengine.video_generation"
        }
        "volcengine" if task_poll_path_matches(path, "v1/tasks") => "volcengine.task_query",
        "volcengine" if task_poll_path_matches(path, "api/v3/contents/generations/tasks") => {
            "volcengine.task_query"
        }
        "xai" if path == "/v1/images/generations" => "xai.image_generation",
        "xai" if path == "/v1/images/edits" => "xai.image_edit",
        "xai" if path == "/v1/videos/generations" => "xai.video_generation",
        "xai" if path == "/v1/videos/edits" => "xai.video_edit",
        "xai" if path == "/v1/videos/extensions" => "xai.video_extension",
        "xai" if task_poll_path_matches(path, "v1/images") => "xai.image_generation_task_query",
        "xai" if task_poll_path_matches(path, "v1/videos") => "xai.video_generation_task_query",
        "elevenlabs" if path == "/v1/text-to-speech/{voice_id}" => "elevenlabs.text_to_speech",
        "elevenlabs" if path.starts_with("/v1/text-to-speech/") => "elevenlabs.text_to_speech",
        "elevenlabs" if path == "/v1/voices/add" => "elevenlabs.voices_add",
        "elevenlabs" if path == "/v1/sound-generation" => "elevenlabs.sound_generation",
        "elevenlabs" if path == "/v1/music" => "elevenlabs.music_generation",
        "kling" if path == "/v1/audio/text-to-audio" => "kling.text_to_audio",
        "kling" if path == "/v1/audio/video-to-audio" => "kling.video_to_audio",
        "kling" if task_poll_path_matches(path, "v1/audio/text-to-audio") => {
            "kling.audio_task_query"
        }
        "stability_ai" if path == "/v2beta/audio/stable-audio-2/text-to-audio" => {
            "stability_ai.audio"
        }
        "vidu" if path == "/ent/v2/text2audio" => "vidu.text_to_audio",
        "vidu" if path == "/ent/v2/timing2audio" => "vidu.timing_to_audio",
        "minimax" if path == "/v1/t2a_v2" => "minimax.text_to_speech",
        "minimax" if path == "/v1/music_generation" => "minimax.music_generation",
        "minimax" if path == "/v1/music/generations" => "minimax.music_generation",
        "minimax" if path == "/v1/music/generation" => "minimax.music_generation",
        "minimax" if path == "/v1/image_generation" => "minimax.image_generation",
        "minimax" if path == "/v1/images/generations" => "minimax.image_generation",
        "minimax" if path == "/v1/video_generation" => "minimax.video_generation",
        "minimax" if path == "/v1/query/video_generation" => "minimax.video_generation_task_query",
        "minimax" if path == "/v1/files/retrieve" => "minimax.video_file_retrieve",
        "suno" if path == "/v1/music/generations" => "suno.music_generation",
        "suno" if task_poll_path_matches(path, "v1/music/generations") => "suno.music_task_query",
        "suno" if path == "/v1/music" => "suno.music",
        "xiaomi" if path == "/v1/videos/generations" => "xiaomi.video_generation",
        "vidu" if path == "/ent/v2/reference2image" => "vidu.reference_to_image",
        "alibaba" if path == "/api/v1/services/aigc/text2image/image-synthesis" => {
            "alibaba.image_generation"
        }
        "alibaba" if path == "/api/v1/services/audio/tts/speechsynthesizer" => "alibaba.speech",
        "alibaba" if path == "/api/v1/services/aigc/multimodal-generation/generation" => {
            "alibaba.speech"
        }
        "alibaba" if path == "/api/v1/services/aigc/video-generation/video-synthesis" => {
            "alibaba.video_generation"
        }
        "alibaba" if task_poll_path_matches(path, "api/v1/tasks") => {
            "alibaba.video_generation_task_query"
        }
        "luma_ai" if path == "/dream-machine/v1/generations" => "luma_ai.video_generation",
        "luma_ai" if path == "/dream-machine/v1/generations/video" => "luma_ai.video_generation",
        "luma_ai" if task_poll_path_matches(path, "dream-machine/v1/generations") => {
            "luma_ai.video_generation_task_query"
        }
        "pixverse" if path == "/openapi/v2/video/text/generate" => "pixverse.video_generation",
        "pixverse" if task_poll_path_matches(path, "openapi/v2/video/result") => {
            "pixverse.video_generation_task_query"
        }
        "zhipu" if path == "/api/paas/v4/images/generations" => "zhipu.image_generation",
        "zhipu" if path == "/api/paas/v4/videos/generations" => "zhipu.video_generation",
        "zhipu" if task_poll_path_matches(path, "api/paas/v4/async-result") => {
            "zhipu.video_generation_task_query"
        }
        "mureka" if path == "/v1/song/generate" => "mureka.music_generation",
        "mureka" if task_poll_path_matches(path, "v1/song/query") => {
            "mureka.music_generation_task_query"
        }
        "baidu" if path == "/v2/chat/completions" => "baidu.chat_completions",
        "typesafe" if path == "/v1/systemone" => "typesafe.systemone",
        "runway" | "runwayml" if path == "/v1/text_to_image" => "runway.image_generation",
        "runway" | "runwayml" if path == "/v1/text_to_video" => "runway.text_to_video",
        "runway" | "runwayml" if path == "/v1/image_to_video" => "runway.image_to_video",
        "runway" | "runwayml" if task_poll_path_matches(path, "v1/tasks") => "runway.task_query",
        "stability_ai" | "stability" if path.starts_with("/v2beta/stable-image/generate/") => {
            "stability_ai.image_generation"
        }
        "black_forest_labs" | "bfl" if path == "/v1/get_result" => "black_forest_labs.task_query",
        "black_forest_labs" | "bfl" if path == "/v1/flux-3-video" => {
            "black_forest_labs.video_generation"
        }
        "black_forest_labs" | "bfl" if path.starts_with("/v1/flux-") => {
            "black_forest_labs.image_generation"
        }
        "vidu" if path == "/ent/v2/template" => "vidu.motion_sync",
        "vidu" if path == "/ent/v2/start-end2video" => "vidu.start_end_to_video",
        "vidu" if path == "/ent/v2/text2video" => "vidu.text_to_video",
        "vidu" if path == "/ent/v2/img2video" => "vidu.image_to_video",
        "vidu" if path == "/ent/v2/reference2video" => "vidu.reference_to_video",
        "vidu" if path.starts_with("/ent/v2/tasks/") && path.ends_with("/creations") => {
            "vidu.video_task_query"
        }
        "tencent.cloud" if path == "/vidu/ent/v2/reference2image" => "vidu.reference_to_image",
        "tencent.cloud" if path == "/vidu/ent/v2/start-end2video" => "vidu.start_end_to_video",
        "tencent.cloud" if path == "/vidu/ent/v2/text2video" => "vidu.text_to_video",
        "tencent.cloud" if path == "/vidu/ent/v2/img2video" => "vidu.image_to_video",
        "tencent.cloud" if path == "/vidu/ent/v2/reference2video" => "vidu.reference_to_video",
        "tencent.cloud"
            if path.starts_with("/vidu/ent/v2/tasks/") && path.ends_with("/creations") =>
        {
            "vidu.video_task_query"
        }
        _ => return None,
    };
    Some(api_code)
}

fn gemini_model_action_matches(path: &str, action: &str) -> bool {
    path.starts_with("/v1beta/models/") && path.ends_with(&format!(":{action}"))
}

/// Matches the Veo long-running operation poll path
/// (`/v1beta/models/{model}/operations/{operation_id}`): the create face
/// (`:generateVideos`) returns an operation name and every subsequent poll
/// reads it back under the same model resource.
fn gemini_operation_poll_matches(path: &str) -> bool {
    path.starts_with("/v1beta/models/") && path.contains("/operations/")
}

/// Matches the task-polling path of a vendor family, for example
/// `v1/music/generations`, `v1/videos/generations` or
/// `api/v3/contents/generations/tasks`.
///
/// The family carries its own prefix because the vendors disagree on it: the
/// OpenAI-shaped families answer under `/v1/...` (Kling image tasks, Suno
/// music) while Volcengine's Ark answers the generation task under
/// `/api/v3/contents/generations/tasks`. Every call site passes the full family
/// so there is exactly one poll predicate to reason about (and exactly one for
/// the consistency gate to model — three near-identical helpers used to hide
/// the arms behind names the gate could not resolve).
///
/// Both the literal template and a concrete id are accepted because the
/// inbound path arrives either pre-substituted or templated depending on
/// whether the router resolved a path parameter.
fn task_poll_path_matches(path: &str, family: &str) -> bool {
    let prefix = format!("/{family}/");
    path == format!("/{family}/{{task_id}}")
        || path
            .strip_prefix(prefix.as_str())
            .is_some_and(|task_id| !task_id.trim().is_empty())
}

fn provider_native_model_from_standard_path(path: &str) -> Option<String> {
    let path = path.trim_matches('/');
    let suffix = path
        .strip_prefix("v1beta/models/")
        .or_else(|| path.strip_prefix("v1/models/"))?;
    // Split at the last `:`: the model id itself may contain a colon in a
    // dialect spelling (`models/google:veo-3.0:generateVideos`), while the
    // action suffix is always the final segment.
    let (model, _action) = suffix.rsplit_once(':')?;
    let model = crate::domain::decode_model_path_segment(model);
    let model = crate::domain::normalize_wire_model_id(&model);
    (!model.trim().is_empty()).then_some(model)
}

pub fn canonical_provider_native_catalog_key(
    supplier_code: &str,
    provider_native_model: &str,
) -> String {
    let supplier_code = supplier_code.trim();
    let provider_native_model = provider_native_model.trim();
    let provider_prefix = provider_native_model
        .split('/')
        .map(str::trim)
        .find(|part| !part.is_empty());
    if provider_prefix == Some(supplier_code) {
        provider_native_model.to_owned()
    } else {
        format!("{supplier_code}/{provider_native_model}")
    }
}

/// Compatibility entry paths accepted by the provider-native classifier are
/// not always paths the vendor actually serves. The canonical templates live
/// in `data/ai-routing/resources/vendor-native-resources.json`; this table
/// captures the media routes whose accepted aliases differ from that authority.
///
/// The returned path is the **upstream** path. Keeping the rewrite here means
/// dispatch and asynchronous billing reconciliation resolve the same endpoint.
pub(crate) fn canonical_provider_native_request_path(
    api_code: &str,
    inbound_path: &str,
) -> Option<String> {
    let inbound = inbound_path.trim_end_matches('/');
    if api_code == "kling.task_query" {
        let terminal_segment = inbound
            .rsplit('/')
            .next()
            .map(str::trim)
            .filter(|segment| !segment.is_empty())?;
        if let Some(_rest) = inbound.strip_prefix("/v1/tasks/") {
            return Some(format!("/v1/images/generations/{terminal_segment}"));
        }
        if let Some(_rest) = inbound.strip_prefix("/v1/videos/generations/") {
            return Some(format!("/v1/videos/text2video/{terminal_segment}"));
        }
        // Family-specific official poll paths already carry the right vendor
        // path; keep them verbatim instead of collapsing them back onto the
        // retired `/v1/videos/generations/{id}` alias.
        for family in [
            "/v1/videos/text2video/",
            "/v1/videos/image2video/",
            "/v1/videos/avatar/",
            "/v1/videos/motion-control/",
            "/v1/images/generations/",
        ] {
            if inbound.starts_with(family) {
                return Some(inbound.to_owned());
            }
        }
        return None;
    }
    if api_code == "kling.text_to_video" && inbound.starts_with("/text-to-video/") {
        return Some(inbound.to_owned());
    }
    let template = match api_code {
        "volcengine.video_generation" => "/api/v3/contents/generations/tasks",
        "volcengine.image_generation" => "/api/v3/images/generations",
        "volcengine.task_query" => "/api/v3/contents/generations/tasks/{taskId}",
        "kling.text_to_video" => "/v1/videos/text2video",
        "kling.avatar" => "/v1/videos/avatar/image2video",
        "minimax.music_generation" => "/v1/music_generation",
        _ => return None,
    };
    if !template.contains('{') {
        return Some(template.to_owned());
    }
    let terminal_segment = inbound_path
        .trim_end_matches('/')
        .rsplit('/')
        .next()
        .map(str::trim)
        .filter(|segment| !segment.is_empty())?;
    Some(
        template
            .replace("{taskId}", terminal_segment)
            .replace("{task_id}", terminal_segment)
            .replace("{id}", terminal_segment),
    )
}

/// Upstream task-poll path for every asynchronous media create operation.
/// Vendors such as Kling and Runway publish a task read that is not the create
/// path plus the task id; deriving it from the native create path removes the
/// compatibility-alias ambiguity from completion reconciliation.
pub(crate) fn canonical_media_task_poll_path(
    create_api_code: &str,
    upstream_id: &str,
) -> Option<String> {
    let poll_path = match create_api_code {
        "kling.text_to_video" => format!("/v1/videos/text2video/{upstream_id}"),
        "kling.image_to_video" => format!("/v1/videos/image2video/{upstream_id}"),
        "kling.avatar" => format!("/v1/videos/avatar/image2video/{upstream_id}"),
        "vidu.text_to_video"
        | "vidu.image_to_video"
        | "vidu.start_end_to_video"
        | "vidu.reference_to_video"
        | "vidu.motion_sync" => format!("/ent/v2/tasks/{upstream_id}/creations"),
        "runway.text_to_video" | "runway.image_to_video" => {
            format!("/v1/tasks/{upstream_id}")
        }
        "luma_ai.video_generation" => {
            format!("/dream-machine/v1/generations/{upstream_id}")
        }
        "pixverse.video_generation" => {
            format!("/openapi/v2/video/result/{upstream_id}")
        }
        "minimax.video_generation" => "/v1/query/video_generation".to_owned(),
        "bytedance.video_generation" | "volcengine.video_generation" => {
            format!("/api/v3/contents/generations/tasks/{upstream_id}")
        }
        "suno.music_generation" => format!("/v1/music/generations/{upstream_id}"),
        "mureka.music_generation" => format!("/v1/song/query/{upstream_id}"),
        "kling.text_to_audio" | "kling.video_to_audio" => {
            format!("/v1/audio/text-to-audio/{upstream_id}")
        }
        _ => return None,
    };
    Some(poll_path)
}

fn normalize_provider_api_path(
    supplier_code: &str,
    provider_match_key: &str,
    standard_path: &str,
) -> String {
    let path = normalize_standard_api_path(standard_path);
    let provider_path_prefix = format!(
        "/{}/",
        supplier_code.trim().trim_matches('/').to_ascii_lowercase()
    );
    if let Some(suffix) = path.strip_prefix(&provider_path_prefix) {
        return format!("/{suffix}");
    }
    path.strip_prefix(&format!("/{provider_match_key}/"))
        .map(|suffix| format!("/{suffix}"))
        .unwrap_or(path)
}

pub fn normalize_standard_api_path(value: &str) -> String {
    let value = value.trim();
    let value = if value.starts_with('/') {
        value.to_owned()
    } else {
        format!("/{value}")
    };
    value.to_ascii_lowercase()
}

fn normalize_provider_match_key(value: &str) -> String {
    value
        .trim()
        .trim_matches('/')
        .to_ascii_lowercase()
        .replace(['/', '-', ':'], ".")
        .trim_matches('.')
        .to_owned()
}

fn normalize_supplier_code(value: &str) -> Option<String> {
    let supplier_code = value.trim().trim_matches('/').to_ascii_lowercase();
    (!supplier_code.is_empty()).then_some(supplier_code)
}

fn normalize_endpoint_key(value: &str) -> Option<String> {
    let endpoint_key = normalize_key(value);
    (!endpoint_key.is_empty()).then_some(endpoint_key)
}

fn fallback_route_key(supplier_code: &str, endpoint_key: &str) -> String {
    if endpoint_key.starts_with(&format!("{supplier_code}.")) {
        endpoint_key.to_owned()
    } else {
        format!("{supplier_code}.{endpoint_key}")
    }
}

fn infer_endpoint_key(path: &str) -> String {
    path.trim_matches('/')
        .split('/')
        .rfind(|segment| !segment.is_empty())
        .map(normalize_key)
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| "native_api".to_owned())
}

#[cfg(test)]
mod tests {
    use axum::http::Method;

    use super::*;

    fn classify_post(path: &str, supplier_code: &str) -> InvocationClassification {
        let request = InvocationClassificationRequest::new(Method::POST, path)
            .with_supplier_code(supplier_code);
        ProviderNativeResourceClassifier
            .classify(&request)
            .expect("provider-native classification")
    }

    #[test]
    fn official_vendor_path_variants_classify_to_their_existing_routes() {
        for (supplier_code, path, expected) in [
            (
                "google",
                "/google/v1beta/models/gemini-3-pro-image:predict",
                "gemini.image_generation",
            ),
            (
                "google",
                "/google/v1beta/models/veo-3.1-generate-preview:predictLongRunning",
                "gemini.video_generation",
            ),
            (
                "kling",
                "/kling/motion-control/kling-2.6",
                "kling.motion_control",
            ),
            (
                "kling",
                "/kling/text-to-video/kling-3.0",
                "kling.text_to_video",
            ),
            (
                "kling",
                "/kling/v1/videos/avatar/image2video",
                "kling.avatar",
            ),
            (
                "kling",
                "/kling/v1/videos/image2video",
                "kling.image_to_video",
            ),
            (
                "minimax",
                "/minimax/v1/images/generations",
                "minimax.image_generation",
            ),
            (
                "luma_ai",
                "/luma_ai/dream-machine/v1/generations/video",
                "luma_ai.video_generation",
            ),
            (
                "alibaba",
                "/alibaba/api/v1/services/aigc/multimodal-generation/generation",
                "alibaba.speech",
            ),
        ] {
            let classification = classify_post(path, supplier_code);
            assert_eq!(
                expected, classification.resource.route_key,
                "{supplier_code} {path}"
            );
        }
    }

    #[test]
    fn official_kling_and_minimax_upstream_paths_are_canonicalized_without_losing_new_paths() {
        for path in [
            "/v1/images/generations/task_1",
            "/v1/videos/text2video/task_1",
            "/v1/videos/image2video/task_1",
            "/v1/videos/avatar/image2video/task_1",
            "/v1/videos/motion-control/task_1",
        ] {
            assert_eq!(
                canonical_provider_native_request_path("kling.task_query", path).as_deref(),
                Some(path),
                "official Kling poll path must stay verbatim: {path}"
            );
        }
        assert_eq!(
            canonical_provider_native_request_path("kling.task_query", "/v1/tasks/task_1")
                .as_deref(),
            Some("/v1/images/generations/task_1")
        );
        assert_eq!(
            canonical_provider_native_request_path(
                "kling.task_query",
                "/v1/videos/generations/task_1"
            )
            .as_deref(),
            Some("/v1/videos/text2video/task_1")
        );
        assert_eq!(
            canonical_provider_native_request_path("kling.avatar", "/v1/videos/avatar").as_deref(),
            Some("/v1/videos/avatar/image2video")
        );
        assert_eq!(
            canonical_provider_native_request_path(
                "kling.text_to_video",
                "/text-to-video/kling-3.0"
            )
            .as_deref(),
            Some("/text-to-video/kling-3.0")
        );
        assert_eq!(
            canonical_provider_native_request_path(
                "minimax.music_generation",
                "/v1/music/generations"
            )
            .as_deref(),
            Some("/v1/music_generation")
        );
        assert_eq!(
            canonical_media_task_poll_path("kling.text_to_video", "task_1").as_deref(),
            Some("/v1/videos/text2video/task_1")
        );
        assert_eq!(
            canonical_media_task_poll_path("kling.image_to_video", "task_1").as_deref(),
            Some("/v1/videos/image2video/task_1")
        );
        assert_eq!(
            canonical_media_task_poll_path("kling.avatar", "task_1").as_deref(),
            Some("/v1/videos/avatar/image2video/task_1")
        );
    }

    #[test]
    fn kling_official_task_poll_paths_classify_as_task_query() {
        for path in [
            "/kling/v1/images/generations/task_1",
            "/kling/v1/videos/text2video/task_1",
            "/kling/v1/videos/image2video/task_1",
            "/kling/v1/videos/avatar/task_1",
            "/kling/v1/videos/avatar/image2video/task_1",
            "/kling/v1/videos/motion-control/task_1",
            "/kling/v1/tasks/task_1",
            "/kling/v1/videos/generations/task_1",
        ] {
            let classification = classify_post(path, "kling");
            assert_eq!(
                "kling.task_query", classification.resource.route_key,
                "{path}"
            );
        }
    }

    #[test]
    fn nano_banana_predict_and_legacy_generate_images_classify_to_the_nano_route() {
        for path in [
            "/google/v1beta/models/nano-banana:predict",
            "/google/v1beta/models/nano-banana:generateImages",
        ] {
            let classification = classify_post(path, "google");
            assert_eq!(
                "gemini.nano_banana.image_generation", classification.resource.route_key,
                "{path}"
            );
        }
    }

    #[test]
    fn vendor_utility_official_paths_classify_to_their_new_routes() {
        for (supplier_code, path, expected) in [
            ("anthropic", "/anthropic/v1/files", "anthropic.files"),
            (
                "anthropic",
                "/anthropic/v1/files/file_1/content",
                "anthropic.files",
            ),
            (
                "anthropic",
                "/anthropic/v1/messages/batches",
                "anthropic.message_batches",
            ),
            (
                "anthropic",
                "/anthropic/v1/messages/batches/batch_1/cancel",
                "anthropic.message_batches",
            ),
            (
                "anthropic",
                "/anthropic/v1/messages/count_tokens",
                "anthropic.count_tokens",
            ),
            ("google", "/google/v1beta/files", "gemini.files"),
            ("google", "/google/v1beta/files/file_1", "gemini.files"),
            ("google", "/google/upload/v1beta/files", "gemini.files"),
            (
                "google",
                "/google/v1beta/cachedContents",
                "gemini.cached_contents",
            ),
            (
                "google",
                "/google/v1beta/cachedContents/cache_1",
                "gemini.cached_contents",
            ),
            (
                "google",
                "/google/v1beta/models/gemini-2.5-pro:countTokens",
                "gemini.count_tokens",
            ),
        ] {
            let classification = classify_post(path, supplier_code);
            assert_eq!(
                expected, classification.resource.route_key,
                "{supplier_code} {path}"
            );
        }
    }

    #[test]
    fn anthropic_v1_messages_classifies_as_builtin_chat_route() {
        let classification = classify_post("/v1/messages", "anthropic");
        assert_eq!("anthropic.messages", classification.resource.route_key);
        assert_eq!("anthropic.messages", classification.resource.api_code);
        assert_eq!(
            Some(BillingMeter::LlmInputToken),
            classification.billing.meter
        );
        assert_eq!(RoutingCapability::Chat, classification.resource.capability);
        assert_eq!(
            AiRouteModelRequirement::Required,
            classification.resource.model_requirement
        );
        assert_eq!(
            AiRouteStrategy::StatelessFailover,
            classification.routing.strategy
        );
        assert_eq!(
            AiRouteFailureStrategy::Failover,
            classification.routing.failure_strategy
        );
    }

    #[test]
    fn model_required_builtin_routes_leave_route_kind_to_unified_derivation() {
        // taxonomy 声明 Required 的模型类路由（anthropic.messages）不得再被
        // 分类器硬编码为 API 资源类——历史行为会把请求推进无模型账号路由，
        // 定价预检按 route_key 找价导致 price_not_found(50201)。
        let classification = classify_post("/anthropic/v1/messages", "anthropic");
        assert_eq!(
            None, classification.resource.route_kind,
            "Required 模型类路由必须交由 RouteKind::of 统一推导"
        );

        let classification = classify_post(
            "/google/v1beta/models/gemini-2.5-pro:generateContent",
            "google",
        );
        assert_eq!("gemini.generate_content", classification.resource.route_key);
        assert_eq!(None, classification.resource.route_kind);
    }

    #[test]
    fn provider_native_path_model_decodes_qualified_and_dialect_ids() {
        let classification = classify_post(
            "/google/v1beta/models/google%2Fgemini-2.5-pro:generateContent",
            "google",
        );
        assert_eq!(
            Some("google/gemini-2.5-pro"),
            classification.resource.requested_model.as_deref(),
            "percent-encoded OpenRouter id must be decoded before catalog lookup"
        );
        let classification = classify_post(
            "/google/v1beta/models/google:gemini-2.5-pro:generateContent",
            "google",
        );
        assert_eq!(
            Some("google/gemini-2.5-pro"),
            classification.resource.requested_model.as_deref(),
            "colon dialect must be normalized to the canonical separator"
        );
    }

    #[test]
    fn optional_and_ignored_builtin_routes_stay_api_resource_class() {
        // media_task（Optional）与 account（Ignored）路由维持 API 资源类，
        // 即使请求体携带模型名也不参与模型路由。
        let classification = classify_post("/kling/v1/videos/text2video", "kling");
        assert_eq!("kling.text_to_video", classification.resource.route_key);
        assert_eq!(Some(RouteKind::Api), classification.resource.route_kind);

        let classification = classify_post("/kling/v1/tasks/task_123", "kling");
        assert_eq!("kling.task_query", classification.resource.route_key);
        assert_eq!(Some(RouteKind::Api), classification.resource.route_kind);
    }

    /// The open-api contract publishes `/kling/v1/videos/generations` and
    /// `/kling/v1/videos/generations/{task_id}` alongside the Kling-native
    /// `/v1/videos/text2video`. A path the gateway advertises but the
    /// classifier cannot name fails closed with 50201
    /// "no upstream account routes are configured", even when the account,
    /// credential, group membership and resource grant all exist — so both
    /// families must resolve to the same route keys.
    #[test]
    fn kling_restful_video_paths_classify_like_the_native_ones() {
        let native = classify_post("/kling/v1/videos/text2video", "kling");
        assert_eq!("kling.text_to_video", native.resource.route_key);

        let restful = classify_post("/kling/v1/videos/generations", "kling");
        assert_eq!("kling.text_to_video", restful.resource.route_key);
        assert_eq!(Some(RouteKind::Api), restful.resource.route_kind);

        for path in [
            "/kling/v1/videos/generations/{task_id}",
            "/kling/v1/videos/generations/task_abc123",
        ] {
            let request =
                InvocationClassificationRequest::new(Method::GET, path).with_supplier_code("kling");
            let poll = ProviderNativeResourceClassifier
                .classify(&request)
                .expect("kling task polling classification");
            assert_eq!("kling.task_query", poll.resource.route_key, "for {path}");
            assert_eq!(Some(RouteKind::Api), poll.resource.route_kind, "for {path}");
        }
    }

    /// Ark — the account's real base URL is `https://ark.cn-beijing.volces.com`,
    /// and a vendor-native request is relayed verbatim. The contract therefore
    /// publishes Ark's own paths, and both the create call and the task poll
    /// the generation adapter issues must classify; the OpenAI-shaped aliases
    /// stay recognised for callers already speaking them.
    #[test]
    fn volcengine_ark_paths_classify_alongside_the_openai_shaped_aliases() {
        for path in [
            "/volcengine/api/v3/contents/generations/tasks",
            "/volcengine/v1/videos/generations",
        ] {
            let classification = classify_post(path, "volcengine");
            assert_eq!(
                "volcengine.video_generation", classification.resource.route_key,
                "for {path}"
            );
        }

        let classification = classify_post("/volcengine/api/v3/images/generations", "volcengine");
        assert_eq!(
            "volcengine.image_generation",
            classification.resource.route_key
        );

        for path in [
            "/volcengine/api/v3/contents/generations/tasks/{task_id}",
            "/volcengine/api/v3/contents/generations/tasks/task_abc123",
        ] {
            let request = InvocationClassificationRequest::new(Method::GET, path)
                .with_supplier_code("volcengine");
            let poll = ProviderNativeResourceClassifier
                .classify(&request)
                .expect("volcengine task polling classification");
            assert_eq!(
                "volcengine.task_query", poll.resource.route_key,
                "for {path}"
            );
        }
    }

    #[test]
    fn unknown_fallback_route_keeps_explicit_api_route_kind() {
        let classification = classify_post("/v1/totally-unknown", "anthropic");
        assert_eq!(
            Some(RouteKind::Api),
            classification.resource.route_kind,
            "未知回退路径 fail-closed：显式 API 资源类，不参与模型路由"
        );
    }

    #[test]
    fn anthropic_messages_with_supplier_prefix_still_hits_the_builtin_route() {
        // 公共代理与内部转发会分别以 /anthropic/v1/messages 与
        // /v1/messages 形态到达；supplier 前缀必须被剥掉后命中同一路由。
        let classification = classify_post("/anthropic/v1/messages", "anthropic");
        assert_eq!("anthropic.messages", classification.resource.route_key);
        assert_eq!(
            Some(BillingMeter::LlmInputToken),
            classification.billing.meter
        );
    }

    #[test]
    fn unknown_anthropic_path_still_falls_back_fail_closed() {
        let classification = classify_post("/v1/totally-unknown", "anthropic");
        assert_eq!(
            "anthropic.totally.unknown",
            classification.resource.route_key
        );
        assert_eq!(None, classification.billing.meter);
        assert_eq!(
            RoutingCapability::Network,
            classification.resource.capability
        );
        assert_eq!(
            AiRouteStrategy::StatelessFailClosed,
            classification.routing.strategy
        );
    }

    #[test]
    fn claude_code_route_is_unchanged() {
        let classification = classify_post("/v1/claude-code/sessions", "anthropic");
        assert_eq!("anthropic.claude_code", classification.resource.route_key);
        assert_eq!(
            Some(BillingMeter::LlmInputToken),
            classification.billing.meter
        );
    }

    #[test]
    fn gemini_stream_generate_content_route_is_unchanged() {
        let classification = classify_post(
            "/v1beta/models/gemini-2.5-pro:streamGenerateContent",
            "google",
        );
        assert_eq!(
            "gemini.stream_generate_content",
            classification.resource.route_key
        );
    }

    #[test]
    fn runway_image_and_task_paths_classify_like_the_native_ones() {
        let image = classify_post("/v1/text_to_image", "runway");
        assert_eq!("runway.image_generation", image.resource.route_key);
        assert_eq!(Some(BillingMeter::ImageResult), image.billing.meter);

        let image_ml = classify_post("/v1/text_to_image", "runwayml");
        assert_eq!("runway.image_generation", image_ml.resource.route_key);

        let task = classify_post("/v1/tasks/task_abc123", "runway");
        assert_eq!("runway.task_query", task.resource.route_key);
        assert_eq!(Some(BillingMeter::ApiRequest), task.billing.meter);
    }

    /// Instant voice cloning is a real upstream action (`POST /v1/voices/add`)
    /// that the open-api contract publishes for ElevenLabs. Without an arm it
    /// falls through to the catch-all's synthesised `elevenlabs.add` key, which
    /// carries no meter and is rejected by the pricing preflight, so the
    /// published route would answer 50201 instead of relaying to the vendor.
    #[test]
    fn elevenlabs_voice_clone_classifies_as_its_own_route() {
        let classification = classify_post("/v1/voices/add", "elevenlabs");
        assert_eq!("elevenlabs.voices_add", classification.resource.route_key);
        assert_eq!("elevenlabs.voices_add", classification.resource.api_code);
        assert_eq!(Some(BillingMeter::ApiRequest), classification.billing.meter);
        assert_eq!(RoutingCapability::Audio, classification.resource.capability);
        assert_eq!(
            AiRouteStrategy::CreateThenSticky,
            classification.routing.strategy
        );
        let sticky = classification.routing.sticky.expect("voice clone binding");
        assert_eq!(
            crate::application::StickyMode::CreateThenSticky,
            sticky.mode
        );
        assert_eq!("voice", sticky.object_type);

        // Synthesis with a cloned voice id resolves the voice binding so the
        // call reaches the account that owns the cloned voice.
        let request =
            InvocationClassificationRequest::new(Method::GET, "/v1/text-to-speech/voice_clone_1")
                .with_supplier_code("elevenlabs");
        let tts = ProviderNativeResourceClassifier
            .classify(&request)
            .expect("elevenlabs tts classification");
        assert_eq!("elevenlabs.text_to_speech", tts.resource.route_key);
        assert_eq!(Some(BillingMeter::TtsInputCharacter), tts.billing.meter);
        assert_eq!(AiRouteStrategy::LookupSticky, tts.routing.strategy);
        let sticky = tts.routing.sticky.expect("cloned voice lookup");
        assert_eq!(crate::application::StickyMode::LookupSticky, sticky.mode);
        assert_eq!("voice", sticky.object_type);
        assert_eq!(Some("voice_clone_1"), sticky.object_id.as_deref());
    }

    /// Runway's video surface is two unified endpoints behind one `/v1/tasks`
    /// poll. Both must classify: a caller submitting text uses
    /// `/v1/text_to_video`, a caller submitting a first frame uses
    /// `/v1/image_to_video`, and neither may fall through to the catch-all's
    /// synthesised key (which carries no meter and fails the pricing preflight).
    #[test]
    fn runway_video_paths_classify_like_the_native_ones() {
        let text = classify_post("/v1/text_to_video", "runway");
        assert_eq!("runway.text_to_video", text.resource.route_key);
        assert_eq!(Some(BillingMeter::VideoResult), text.billing.meter);

        let image = classify_post("/v1/image_to_video", "runwayml");
        assert_eq!("runway.image_to_video", image.resource.route_key);
        assert_eq!(Some(BillingMeter::VideoResult), image.billing.meter);
    }

    #[test]
    fn black_forest_labs_flux_paths_classify_like_the_native_ones() {
        let image = classify_post("/v1/flux-2-pro", "black_forest_labs");
        assert_eq!(
            "black_forest_labs.image_generation",
            image.resource.route_key
        );
        assert_eq!(Some(BillingMeter::ImageResult), image.billing.meter);

        let image_bfl = classify_post("/v1/flux-2-pro", "bfl");
        assert_eq!(
            "black_forest_labs.image_generation",
            image_bfl.resource.route_key
        );

        let task = classify_post("/v1/get_result?id=abc", "black_forest_labs");
        assert_eq!("black_forest_labs.task_query", task.resource.route_key);
        assert_eq!(Some(BillingMeter::ApiRequest), task.billing.meter);
    }

    /// FLUX 3 video submits to its own endpoint and shares the `/v1/get_result`
    /// poll with the image surface. The exact video arm must win over the
    /// `flux-` prefix arm (which would mis-bill a video submit as an image).
    #[test]
    fn black_forest_labs_flux_video_path_classifies_like_the_native_one() {
        let video = classify_post("/v1/flux-3-video", "black_forest_labs");
        assert_eq!(
            "black_forest_labs.video_generation",
            video.resource.route_key
        );
        assert_eq!(Some(BillingMeter::VideoResult), video.billing.meter);

        let video_bfl = classify_post("/v1/flux-3-video", "bfl");
        assert_eq!(
            "black_forest_labs.video_generation",
            video_bfl.resource.route_key
        );

        // The image surface must still classify after the new arm.
        let image = classify_post("/v1/flux-3-image", "black_forest_labs");
        assert_eq!(
            "black_forest_labs.image_generation",
            image.resource.route_key
        );
    }

    #[test]
    fn stability_ai_stable_image_generate_path_classifies_like_the_native_one() {
        let core = classify_post("/v2beta/stable-image/generate/core", "stability_ai");
        assert_eq!("stability_ai.image_generation", core.resource.route_key);
        assert_eq!(Some(BillingMeter::ImageResult), core.billing.meter);

        let ultra = classify_post("/v2beta/stable-image/generate/ultra", "stability");
        assert_eq!("stability_ai.image_generation", ultra.resource.route_key);
        assert_eq!(Some(BillingMeter::ImageResult), ultra.billing.meter);
    }

    /// MiniMax's media surface is four published doors: a synchronous image
    /// generation, a video task submit, the task query, and the file retrieve
    /// that turns the query's `file_id` into a download URL. A caller that can
    /// submit a video but cannot query or fetch it has no working flow, so each
    /// step must classify onto its own route.
    #[test]
    fn minimax_media_paths_classify_onto_their_own_routes() {
        let image = classify_post("/v1/image_generation", "minimax");
        assert_eq!("minimax.image_generation", image.resource.route_key);
        assert_eq!(Some(BillingMeter::ImageResult), image.billing.meter);

        let video = classify_post("/v1/video_generation", "minimax");
        assert_eq!("minimax.video_generation", video.resource.route_key);
        assert_eq!(Some(BillingMeter::VideoResult), video.billing.meter);

        let polls = [
            (
                "/v1/query/video_generation",
                "minimax.video_generation_task_query",
            ),
            ("/v1/files/retrieve", "minimax.video_file_retrieve"),
        ];
        for (path, route_key) in polls {
            let request = InvocationClassificationRequest::new(Method::GET, path)
                .with_supplier_code("minimax");
            let classification = ProviderNativeResourceClassifier
                .classify(&request)
                .expect("minimax media retrieval classification");
            assert_eq!(route_key, classification.resource.route_key, "for {path}");
            assert_eq!(
                Some(BillingMeter::ApiRequest),
                classification.billing.meter,
                "for {path}"
            );
        }
    }

    /// Grok Imagine publishes seven media doors, one per official path: image
    /// generation and edit, the deferred-image poll, video generation, edit and
    /// extension, and the video poll. The literal arms must win over the two
    /// `task_poll_path_matches` arms, which also match `/v1/images/generations`
    /// and `/v1/videos/generations`.
    #[test]
    fn xai_media_paths_classify_onto_their_own_routes() {
        let posts = [
            (
                "/v1/images/generations",
                "xai.image_generation",
                BillingMeter::ImageResult,
            ),
            (
                "/v1/images/edits",
                "xai.image_edit",
                BillingMeter::ImageResult,
            ),
            (
                "/v1/videos/generations",
                "xai.video_generation",
                BillingMeter::VideoResult,
            ),
            (
                "/v1/videos/edits",
                "xai.video_edit",
                BillingMeter::VideoResult,
            ),
            (
                "/v1/videos/extensions",
                "xai.video_extension",
                BillingMeter::VideoResult,
            ),
        ];
        for (path, route_key, meter) in posts {
            let classification = classify_post(path, "xai");
            assert_eq!(route_key, classification.resource.route_key, "for {path}");
            assert_eq!(Some(meter), classification.billing.meter, "for {path}");
        }

        let polls = [
            ("/v1/images/req_abc123", "xai.image_generation_task_query"),
            ("/v1/videos/req_abc123", "xai.video_generation_task_query"),
        ];
        for (path, route_key) in polls {
            let request =
                InvocationClassificationRequest::new(Method::GET, path).with_supplier_code("xai");
            let classification = ProviderNativeResourceClassifier
                .classify(&request)
                .expect("xai deferred poll classification");
            assert_eq!(route_key, classification.resource.route_key, "for {path}");
            assert_eq!(
                Some(BillingMeter::ApiRequest),
                classification.billing.meter,
                "for {path}"
            );
        }
    }

    /// The vendors whose catalog models declare `apiFormat = vendor_native` must
    /// classify onto their own catalogued route, not onto the catch-all's
    /// synthesised `<vendor>.<last.path.segment>` key.
    ///
    /// The synthesised key matches no taxonomy entry, so the classification
    /// carries `meter: None` and `StatelessFailClosed`, and the fail-closed
    /// pricing preflight then refuses a request whose account, credential,
    /// group membership and resource grant are all present. `alibaba` and
    /// `zhipu` are the pairs that make the point: their *video* models are
    /// native while their chat / embedding models are `openai_compatible`, so
    /// only the video paths may classify for those families and the chat /
    /// embedding paths must keep falling through to the generic face. Their
    /// *image* native paths are listed too, because the open-api contract
    /// publishes them as doors — see the arm-table comment above.
    #[test]
    fn vendor_native_models_classify_onto_their_own_endpoints() {
        let native_video = [
            (
                "alibaba",
                "/api/v1/services/aigc/video-generation/video-synthesis",
                "alibaba.video_generation",
            ),
            (
                "luma_ai",
                "/dream-machine/v1/generations",
                "luma_ai.video_generation",
            ),
            (
                "pixverse",
                "/openapi/v2/video/text/generate",
                "pixverse.video_generation",
            ),
            (
                "zhipu",
                "/api/paas/v4/videos/generations",
                "zhipu.video_generation",
            ),
        ];
        for (vendor, path, route_key) in native_video {
            let classification = classify_post(path, vendor);
            assert_eq!(route_key, classification.resource.route_key, "for {vendor}");
            assert_eq!(
                Some(BillingMeter::VideoResult),
                classification.billing.meter,
                "for {vendor}"
            );
        }

        // The two vendors whose native image endpoint the open-api contract
        // publishes as a door even though their catalog image models bind to
        // the OpenAI-compatible face. A caller that dials the published path
        // must land on the vendor's own `*.image_generation` route; otherwise
        // the door answers `50201 no upstream account routes are configured`.
        let native_image = [
            (
                "alibaba",
                "/api/v1/services/aigc/text2image/image-synthesis",
                "alibaba.image_generation",
            ),
            (
                "zhipu",
                "/api/paas/v4/images/generations",
                "zhipu.image_generation",
            ),
        ];
        for (vendor, path, route_key) in native_image {
            let classification = classify_post(path, vendor);
            assert_eq!(route_key, classification.resource.route_key, "for {vendor}");
            assert_eq!(
                Some(BillingMeter::ImageResult),
                classification.billing.meter,
                "for {vendor}"
            );
        }

        // Classification lower-cases the path, so DashScope's case-sensitive
        // `SpeechSynthesizer` segment must still classify — in either spelling.
        // The upstream request is built from the original URI, so the vendor
        // receives the case it published.
        for path in [
            "/api/v1/services/audio/tts/SpeechSynthesizer",
            "/api/v1/services/audio/tts/speechsynthesizer",
        ] {
            let speech = classify_post(path, "alibaba");
            assert_eq!("alibaba.speech", speech.resource.route_key, "for {path}");
            assert_eq!(Some(BillingMeter::TtsInputCharacter), speech.billing.meter);
        }

        let music = classify_post("/v1/song/generate", "mureka");
        assert_eq!("mureka.music_generation", music.resource.route_key);
        assert_eq!(Some(BillingMeter::MusicOutputSecond), music.billing.meter);

        let chat = classify_post("/v2/chat/completions", "baidu");
        assert_eq!("baidu.chat_completions", chat.resource.route_key);
        assert_eq!(Some(BillingMeter::LlmInputToken), chat.billing.meter);

        // TypeSafe AI's System One decision surface. It is reached through the
        // same `vendor_native` passthrough as Baidu's native chat surface — the
        // gateway forwards the `state` / `questions` body verbatim — so the
        // classification is the same shape and must carry the LLM input meter,
        // which is the only meter TypeSafe bills against.
        let system_one = classify_post("/v1/systemone", "typesafe");
        assert_eq!("typesafe.systemone", system_one.resource.route_key);
        assert_eq!(Some(BillingMeter::LlmInputToken), system_one.billing.meter);
    }

    /// The async poll each of those vendors exposes is its own routable
    /// endpoint. Without an arm the poll falls through to the synthesised key
    /// and loses its meter, so a caller that submits a task can never collect
    /// the result.
    #[test]
    fn vendor_native_async_polls_classify_onto_their_task_query_routes() {
        let polls = [
            (
                "alibaba",
                "/api/v1/tasks/task_abc123",
                "alibaba.video_generation_task_query",
            ),
            (
                "luma_ai",
                "/dream-machine/v1/generations/gen_abc123",
                "luma_ai.video_generation_task_query",
            ),
            (
                "pixverse",
                "/openapi/v2/video/result/12345",
                "pixverse.video_generation_task_query",
            ),
            (
                "zhipu",
                "/api/paas/v4/async-result/task_abc123",
                "zhipu.video_generation_task_query",
            ),
            (
                "mureka",
                "/v1/song/query/435134",
                "mureka.music_generation_task_query",
            ),
        ];
        for (vendor, path, route_key) in polls {
            let request =
                InvocationClassificationRequest::new(Method::GET, path).with_supplier_code(vendor);
            let classification = ProviderNativeResourceClassifier
                .classify(&request)
                .expect("vendor-native task polling classification");
            assert_eq!(route_key, classification.resource.route_key, "for {path}");
            assert_eq!(
                Some(BillingMeter::ApiRequest),
                classification.billing.meter,
                "for {path}"
            );
        }
    }

    #[test]
    fn vendor_native_async_polls_look_up_the_creating_accounts_task_binding() {
        use crate::application::{StickyMode, StickyScope};

        for (vendor, path, route_key, expected_task) in [
            (
                "kling",
                "/v1/tasks/task_abc123",
                "kling.task_query",
                "task_abc123",
            ),
            (
                "kling",
                "/v1/videos/generations/task_video_1",
                "kling.task_query",
                "task_video_1",
            ),
            (
                "kling",
                "/v1/audio/text-to-audio/audio_task_1",
                "kling.audio_task_query",
                "audio_task_1",
            ),
            (
                "vidu",
                "/ent/v2/tasks/vidu_task_1/creations",
                "vidu.video_task_query",
                "vidu_task_1",
            ),
            (
                "volcengine",
                "/api/v3/contents/generations/tasks/volc_task_1",
                "volcengine.task_query",
                "volc_task_1",
            ),
            (
                "jimeng",
                "/v1/tasks/jimeng_task_1",
                "jimeng.task_query",
                "jimeng_task_1",
            ),
            (
                "suno",
                "/v1/music/generations/suno_task_1",
                "suno.music_task_query",
                "suno_task_1",
            ),
            (
                "mureka",
                "/v1/song/query/mureka_task_1",
                "mureka.music_generation_task_query",
                "mureka_task_1",
            ),
            (
                "google",
                "/v1beta/models/veo-3.0-generate-preview/operations/op_1",
                "gemini.video_task_query",
                "models/veo-3.0-generate-preview/operations/op_1",
            ),
            (
                "alibaba",
                "/api/v1/tasks/ali_task_1",
                "alibaba.video_generation_task_query",
                "ali_task_1",
            ),
            (
                "luma_ai",
                "/dream-machine/v1/generations/luma_task_1",
                "luma_ai.video_generation_task_query",
                "luma_task_1",
            ),
            (
                "pixverse",
                "/openapi/v2/video/result/42",
                "pixverse.video_generation_task_query",
                "42",
            ),
            (
                "xai",
                "/v1/videos/xai_req_1",
                "xai.video_generation_task_query",
                "xai_req_1",
            ),
            (
                "xai",
                "/v1/images/xai_img_1",
                "xai.image_generation_task_query",
                "xai_img_1",
            ),
            (
                "zhipu",
                "/api/paas/v4/async-result/zhipu_task_1",
                "zhipu.video_generation_task_query",
                "zhipu_task_1",
            ),
            (
                "runway",
                "/v1/tasks/runway_task_1",
                "runway.task_query",
                "runway_task_1",
            ),
            (
                "black_forest_labs",
                "/v1/get_result?id=bfl_task_1",
                "black_forest_labs.task_query",
                "bfl_task_1",
            ),
            (
                "minimax",
                "/v1/query/video_generation?task_id=mm_task_1",
                "minimax.video_generation_task_query",
                "mm_task_1",
            ),
            (
                "bytedance",
                "/api/v3/contents/generations/tasks/bd_task_1",
                "bytedance.task_query",
                "bd_task_1",
            ),
            (
                "minimax",
                "/v1/files/retrieve?file_id=mm_file_1",
                "minimax.video_file_retrieve",
                "mm_file_1",
            ),
        ] {
            let request =
                InvocationClassificationRequest::new(Method::GET, path).with_supplier_code(vendor);
            let classification = ProviderNativeResourceClassifier
                .classify(&request)
                .expect("vendor-native task polling classification");
            assert_eq!(route_key, classification.resource.route_key, "for {path}");
            assert_eq!(
                AiRouteStrategy::LookupSticky,
                classification.routing.strategy,
                "for {path}"
            );
            let sticky = classification
                .routing
                .sticky
                .expect("a task poll resolves the creating account's binding");
            assert_eq!(StickyMode::LookupSticky, sticky.mode, "for {path}");
            assert_eq!(StickyScope::Object, sticky.scope, "for {path}");
            assert_eq!("task", sticky.object_type, "for {path}");
            assert_eq!(
                Some(expected_task),
                sticky.object_id.as_deref(),
                "for {path}"
            );
        }
    }

    #[test]
    fn task_poll_query_ids_are_percent_decoded() {
        assert_eq!(
            task_poll_object_id(
                "minimax.video_generation_task_query",
                "/v1/query/video_generation",
                "/v1/query/video_generation",
                Some("task_id=mm%5Ftask%5F1")
            )
            .as_deref(),
            Some("mm_task_1")
        );
        assert_eq!(
            task_poll_object_id(
                "black_forest_labs.task_query",
                "/v1/get_result",
                "/v1/get_result",
                Some("id=bfl%2Ftask%201")
            )
            .as_deref(),
            Some("bfl/task 1")
        );
        assert_eq!(
            task_poll_object_id(
                "elevenlabs.text_to_speech",
                "/v1/text-to-speech/21m00tcm4tlvdq8ikwam",
                "/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM",
                None
            )
            .as_deref(),
            Some("21m00Tcm4TlvDq8ikWAM"),
            "voice ids keep their original case"
        );
    }
}
