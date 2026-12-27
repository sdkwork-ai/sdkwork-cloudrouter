use axum::http::Method;

use super::{
    InvocationBilling, InvocationClassification, InvocationClassificationRequest, InvocationError,
    InvocationErrorKind, InvocationResource, InvocationRouting, InvocationSurface, ResourceType,
    StickyRouting,
};
use crate::domain::{AiRouteModelRequirement, AiRouteStrategy, BillingMeter, RoutingCapability};

#[derive(Debug, Clone, Default)]
pub struct OpenAiResourceClassifier;

#[derive(Debug, Clone)]
struct OpenAiRouteSpec {
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    model_requirement: AiRouteModelRequirement,
    meter: Option<BillingMeter>,
    billing_mode: ClassifiedBillingMode,
    strategy: AiRouteStrategy,
    sticky_object_type: Option<&'static str>,
    sticky_scope: ClassifiedStickyScope,
    /// Catalog model that owns the rate for an operation whose route key is a
    /// management surface (for example vector-store search uses the
    /// `openai/vector-stores` tool SKU). `None` keeps the route-key behavior.
    billing_model: Option<&'static str>,
    billing_catalog_key: Option<&'static str>,
}

#[derive(Debug, Clone, Copy)]
enum ClassifiedBillingMode {
    Free,
    ApiRequest,
    Composite,
}

#[derive(Debug, Clone, Copy)]
enum ClassifiedStickyScope {
    None,
    ObjectCreate,
    ObjectLookup,
    ParentLookup,
}

impl super::InvocationResourceClassifier for OpenAiResourceClassifier {
    fn classify(
        &self,
        request: &InvocationClassificationRequest,
    ) -> Result<InvocationClassification, InvocationError> {
        let spec = classify_openai_spec(&request.method, &request.path)?;
        Ok(spec.into_classification(&request.path))
    }
}

impl OpenAiRouteSpec {
    fn into_classification(self, path: &str) -> InvocationClassification {
        let parent_resource_type =
            parent_resource_type_for(self.sticky_scope, self.resource_type.clone());
        let resource_id = object_id_for(self.sticky_scope, self.sticky_object_type, path);
        let sticky_object_id = object_id_for(
            ClassifiedStickyScope::ObjectLookup,
            self.sticky_object_type,
            path,
        );
        let parent_object_id = parent_object_id_for(self.sticky_scope, path);
        let resource = InvocationResource {
            surface: InvocationSurface::OpenAiCompatible,
            provider_family: None,
            supplier_code: None,
            route_key: self.route_key.to_owned(),
            api_code: self.api_code.to_owned(),
            endpoint_key: None,
            operation_id: None,
            resource_type: self.resource_type,
            resource_id,
            parent_resource_type,
            parent_resource_id: parent_object_id.clone(),
            capability: self.capability,
            model_requirement: self.model_requirement,
            route_kind: None,
            requested_model: self.billing_model.map(str::to_owned),
            requested_model_catalog_key: self.billing_catalog_key.map(str::to_owned),
            resolved_vendor_codes: Vec::new(),
            provider_native_model: None,
        };
        let billing = match self.billing_mode {
            ClassifiedBillingMode::Free => InvocationBilling::free(),
            ClassifiedBillingMode::ApiRequest => {
                InvocationBilling::api_request(self.meter.unwrap_or(BillingMeter::ApiRequest))
            }
            ClassifiedBillingMode::Composite => {
                InvocationBilling::composite(self.meter.unwrap_or(BillingMeter::LlmInputToken))
            }
        };
        let sticky = match (self.sticky_scope, self.sticky_object_type) {
            (ClassifiedStickyScope::ObjectCreate, Some(object_type)) => {
                Some(StickyRouting::create(object_type))
            }
            (ClassifiedStickyScope::ObjectLookup, Some(object_type)) => {
                sticky_object_id.map(|object_id| StickyRouting::lookup(object_type, object_id))
            }
            (ClassifiedStickyScope::ParentLookup, Some(object_type)) => {
                parent_object_id.map(|parent_id| StickyRouting::parent(object_type, parent_id))
            }
            _ => None,
        };
        let routing = InvocationRouting::new(self.strategy, sticky);
        InvocationClassification::new(resource, billing, routing)
    }
}

fn classify_openai_spec(method: &Method, path: &str) -> Result<OpenAiRouteSpec, InvocationError> {
    if method == Method::POST && path == "/v1/chat/completions" {
        return Ok(model(
            "openai/model/chat_completions",
            "openai.chat_completions",
            ResourceType::ChatCompletion,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
        ));
    }
    if path == "/v1/chat/completions" {
        return Ok(api(
            "openai/management/chat_completions",
            "openai.chat_completions",
            ResourceType::ChatCompletion,
            RoutingCapability::Chat,
        ));
    }
    if let Some(rest) = path.strip_prefix("/v1/chat/completions/") {
        if !rest.is_empty() {
            return Ok(api(
                "openai/management/chat_completions",
                "openai.chat_completions",
                ResourceType::ChatCompletion,
                RoutingCapability::Chat,
            ));
        }
    }
    if method == Method::POST && path == "/v1/completions" {
        return Ok(model(
            "openai/model/completions",
            "openai.completions",
            ResourceType::ChatCompletion,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
        ));
    }
    if method == Method::POST && path == "/v1/embeddings" {
        return Ok(model(
            "openai/model/embeddings",
            "openai.embeddings",
            ResourceType::Embedding,
            RoutingCapability::Embedding,
            BillingMeter::EmbeddingInputToken,
        ));
    }
    if method == Method::POST && path == "/v1/responses" {
        return Ok(sticky_model(
            "openai/model/responses",
            "openai.responses",
            ResourceType::Response,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
            "response",
        ));
    }
    if path.starts_with("/v1/responses/") {
        return Ok(lookup_api(
            "openai/management/responses",
            "openai.responses",
            ResourceType::Response,
            RoutingCapability::Chat,
            "response",
        ));
    }
    if method == Method::POST && path == "/v1/images/generations" {
        return Ok(model_optional(
            "openai/model/images/generations",
            "openai.images.generations",
            ResourceType::Image,
            RoutingCapability::Image,
            BillingMeter::ImageResult,
        ));
    }
    if method == Method::POST && path == "/v1/images/edits" {
        return Ok(model_optional(
            "openai/model/images/edits",
            "openai.images.edits",
            ResourceType::Image,
            RoutingCapability::Image,
            BillingMeter::ImageResult,
        ));
    }
    if method == Method::POST && path == "/v1/images/variations" {
        return Ok(model_optional(
            "openai/model/images/variations",
            "openai.images.variations",
            ResourceType::Image,
            RoutingCapability::Image,
            BillingMeter::ImageResult,
        ));
    }
    if method == Method::POST && path == "/v1/audio/speech" {
        return Ok(model(
            "openai/model/audio",
            "openai.audio.speech",
            ResourceType::Audio,
            RoutingCapability::Audio,
            BillingMeter::TtsInputCharacter,
        ));
    }
    if method == Method::POST && path == "/v1/audio/transcriptions" {
        return Ok(model_optional(
            "openai/model/audio",
            "openai.audio.transcriptions",
            ResourceType::Audio,
            RoutingCapability::Audio,
            BillingMeter::SttAudioMinute,
        ));
    }
    if method == Method::POST && path == "/v1/audio/translations" {
        return Ok(model_optional(
            "openai/model/audio",
            "openai.audio.translations",
            ResourceType::Audio,
            RoutingCapability::Audio,
            BillingMeter::SttAudioMinute,
        ));
    }
    if path == "/v1/audio/voices" {
        return Ok(api(
            "openai/management/audio_voices",
            "openai.audio.voices",
            ResourceType::Audio,
            RoutingCapability::Audio,
        ));
    }
    if method == Method::GET && path.starts_with("/v1/audio/voices/") {
        // Single-voice retrieval. Voice *creation* and *listing*
        // (`POST`/`GET /v1/audio/voices`) are routed management surfaces, but
        // per-voice retrieval has no upstream route account, so it is answered
        // locally (`501`, as the contract declares) instead of 404-ing after
        // the mounted route failed classification.
        return Ok(api(
            "openai/management/audio_voices",
            "openai.audio.voices",
            ResourceType::Audio,
            RoutingCapability::Audio,
        ));
    }
    if path.starts_with("/v1/audio/voice_consents/") {
        return Ok(api(
            "openai/management/audio_voice_consents",
            "openai.audio.voice_consents",
            ResourceType::Audio,
            RoutingCapability::Audio,
        ));
    }
    if path == "/v1/audio/voice_consents" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/audio_voice_consents",
                "openai.audio.voice_consents",
                ResourceType::Audio,
                RoutingCapability::Audio,
                "audio_voice_consent",
            ));
        }
        return Ok(api(
            "openai/management/audio_voice_consents",
            "openai.audio.voice_consents",
            ResourceType::Audio,
            RoutingCapability::Audio,
        ));
    }
    if method == Method::POST && path == "/v1/moderations" {
        return Ok(api(
            "openai.moderations",
            "openai.moderations",
            ResourceType::Moderation,
            RoutingCapability::Network,
        ));
    }
    // DeepSeek's standalone web tools (`POST /v1/tools/search` and
    // `POST /v1/tools/fetch`) are published on the `/v1` OpenAI-compatible
    // ingress but speak DeepSeek's own raw JSON protocol, not the OpenAI chat
    // schema. They are request-billed — DeepSeek charges per successful call,
    // never per returned result — so they classify with
    // `AiRouteModelRequirement::Ignored` + `BillingMeter::ApiRequest` through
    // the `api()` helper, which is exactly the `api_request_policy()` branch of
    // `BillingPolicyInterceptor`. Without these arms the gateway answers 404 for
    // a path the open-api contract advertises.
    if method == Method::POST && path == "/v1/tools/search" {
        return Ok(api_with_billing_model(
            "deepseek/web/tools_search",
            "deepseek.web_search",
            ResourceType::ProviderNativeApi,
            RoutingCapability::Network,
            "web_tools",
            "deepseek/web_tools",
        ));
    }
    if method == Method::POST && path == "/v1/tools/fetch" {
        return Ok(api_with_billing_model(
            "deepseek/web/tools_fetch",
            "deepseek.web_fetch",
            ResourceType::ProviderNativeApi,
            RoutingCapability::Network,
            "web_tools",
            "deepseek/web_tools",
        ));
    }
    if method == Method::GET && path == "/v1/models" {
        return Ok(free_endpoint(
            "openai/management/models",
            "openai.models",
            RoutingCapability::Network,
        ));
    }
    if method == Method::GET && path.starts_with("/v1/models/") {
        // Single-model retrieval. The gateway serves the group-scoped model
        // *list* locally (`openai.models` above) and has no per-model upstream
        // route account, so this is a locally-answered free endpoint rather
        // than a dead ingress: the contract publishes it with a `501`
        // response, which `apply_gateway_dispatch_defaults` synthesises.
        //
        // Without this arm the path reached a mounted route and then died in
        // `classify_request` as `ResourceClassification`, surfacing as a 404
        // on a path the contract advertises.
        return Ok(free_endpoint(
            "openai/management/models",
            "openai.models",
            RoutingCapability::Network,
        ));
    }
    if method == Method::GET && path == "/v1/vendors" {
        // Cloud Router extension: vendors/models reachable for the gateway
        // key, served as a synthetic local response (see
        // `apply_gateway_dispatch_defaults`).
        return Ok(free_endpoint(
            "openai/management/vendors",
            "openai.vendors",
            RoutingCapability::Network,
        ));
    }
    if path == "/v1/files" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/files",
                "openai.files",
                ResourceType::File,
                RoutingCapability::Network,
                "file",
            ));
        }
        return Ok(api(
            "openai/management/files",
            "openai.files",
            ResourceType::File,
            RoutingCapability::Network,
        ));
    }
    if path.starts_with("/v1/files/") {
        return Ok(lookup_api(
            "openai/management/files",
            "openai.files",
            ResourceType::File,
            RoutingCapability::Network,
            "file",
        ));
    }
    if path == "/v1/uploads" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/uploads",
                "openai.uploads",
                ResourceType::Upload,
                RoutingCapability::Network,
                "upload",
            ));
        }
        return Ok(api(
            "openai/management/uploads",
            "openai.uploads",
            ResourceType::Upload,
            RoutingCapability::Network,
        ));
    }
    if path.starts_with("/v1/uploads/") {
        return Ok(lookup_api(
            "openai/management/uploads",
            "openai.uploads",
            ResourceType::Upload,
            RoutingCapability::Network,
            "upload",
        ));
    }
    if path == "/v1/threads" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/threads",
                "openai.threads",
                ResourceType::Thread,
                RoutingCapability::Chat,
                "thread",
            ));
        }
        return Ok(api(
            "openai/management/threads",
            "openai.threads",
            ResourceType::Thread,
            RoutingCapability::Chat,
        ));
    }
    if method == Method::POST && path == "/v1/threads/runs" {
        return Ok(create_composite_api(
            "openai/management/threads",
            "openai.threads",
            ResourceType::Thread,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
            "thread",
        ));
    }
    if method == Method::POST && path.starts_with("/v1/threads/") && path.ends_with("/runs") {
        return Ok(parent_composite_api(
            "openai/management/threads",
            "openai.threads",
            ResourceType::Thread,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
            "thread",
        ));
    }
    if path.starts_with("/v1/threads/") {
        return Ok(lookup_composite_api(
            "openai/management/threads",
            "openai.threads",
            ResourceType::Thread,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
            "thread",
        ));
    }
    if path == "/v1/assistants" {
        if method == Method::POST {
            return Ok(create_model_optional_api(
                "openai/management/assistants",
                "openai.assistants",
                ResourceType::Assistant,
                RoutingCapability::Chat,
                "assistant",
            ));
        }
        return Ok(api(
            "openai/management/assistants",
            "openai.assistants",
            ResourceType::Assistant,
            RoutingCapability::Chat,
        ));
    }
    if path.starts_with("/v1/assistants/") {
        return Ok(lookup_api(
            "openai/management/assistants",
            "openai.assistants",
            ResourceType::Assistant,
            RoutingCapability::Chat,
            "assistant",
        ));
    }
    if path == "/v1/vector_stores" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/vector_stores",
                "openai.vector_stores",
                ResourceType::VectorStore,
                RoutingCapability::Embedding,
                "vector_store",
            ));
        }
        return Ok(api(
            "openai/management/vector_stores",
            "openai.vector_stores",
            ResourceType::VectorStore,
            RoutingCapability::Embedding,
        ));
    }
    if method == Method::POST && path.starts_with("/v1/vector_stores/") && path.ends_with("/search")
    {
        return Ok(api_with_billing_model(
            "openai/management/vector_stores",
            "openai.vector_stores.search",
            ResourceType::VectorStore,
            RoutingCapability::Embedding,
            "vector-stores",
            "openai/vector-stores",
        ));
    }
    if path.starts_with("/v1/vector_stores/") {
        return Ok(lookup_api(
            "openai/management/vector_stores",
            "openai.vector_stores",
            ResourceType::VectorStore,
            RoutingCapability::Embedding,
            "vector_store",
        ));
    }
    if path == "/v1/batches" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/batches",
                "openai.batches",
                ResourceType::Batch,
                RoutingCapability::Network,
                "batch",
            ));
        }
        return Ok(api(
            "openai/management/batches",
            "openai.batches",
            ResourceType::Batch,
            RoutingCapability::Network,
        ));
    }
    if path.starts_with("/v1/batches/") {
        return Ok(lookup_api(
            "openai/management/batches",
            "openai.batches",
            ResourceType::Batch,
            RoutingCapability::Network,
            "batch",
        ));
    }
    if path == "/v1/conversations" {
        if method == Method::POST {
            return Ok(create_model_optional_api(
                "openai/management/conversations",
                "openai.conversations",
                ResourceType::Conversation,
                RoutingCapability::Chat,
                "conversation",
            ));
        }
        return Ok(api(
            "openai/management/conversations",
            "openai.conversations",
            ResourceType::Conversation,
            RoutingCapability::Chat,
        ));
    }
    if path.starts_with("/v1/conversations/") {
        return Ok(lookup_composite_api(
            "openai/management/conversations",
            "openai.conversations",
            ResourceType::Conversation,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
            "conversation",
        ));
    }
    if path == "/v1/containers" {
        if method == Method::POST {
            return Ok(create_api(
                "openai/management/containers",
                "openai.containers",
                ResourceType::Container,
                RoutingCapability::Network,
                "container",
            ));
        }
        return Ok(api(
            "openai/management/containers",
            "openai.containers",
            ResourceType::Container,
            RoutingCapability::Network,
        ));
    }
    if path.starts_with("/v1/containers/") {
        return Ok(lookup_api(
            "openai/management/containers",
            "openai.containers",
            ResourceType::Container,
            RoutingCapability::Network,
            "container",
        ));
    }
    if path == "/v1/videos" {
        // `openai.video` 是**聚合面**（`POST /v1/videos`），目录把 12 家厂商的
        // 63 个视频模型都挂在它上面（runway / bytedance / kuaishou / minimax /
        // vidu / google / alibaba / pixverse / xai / luma_ai /
        // black_forest_labs / zhipu）——凡是没有自建原生视频面的厂商，
        // 都由这个 OpenAI 兼容面承载。
        //
        // 这里曾经写的是复数 `openai.videos`：那是一个**只存在于注释里的**
        // 幽灵端点（`ai_resource` 里确有一行 `api.openai.videos`，但
        // `ai_model_api_endpoint` 对它零绑定）。后果是媒体路由的端点反查永远
        // 查空，于是回落到 route_key `openai/management/videos` 去当模型键查价，
        // 必然 `model not found`——一条**本可售卖**的聚合面被一个字母之差挡住。
        // 目录侧导入器写的一直是单数（`model_catalog_import.rs` 的
        // `endpoint_code: "openai.video"`），分类器必须与之一致。
        if method == Method::POST {
            // 视频生成按**秒**计价，而不是按调用次数：同一条 `POST /v1/videos`
            // 可能渲染 4 秒 720p，也可能渲染 20 秒 1080p，按次计费把上游成本
            // 与对客收费彻底解耦。请求体与响应体都带 `seconds`，抽取层优先读
            // 响应、再回落请求，最终才是 1 秒兜底。
            return Ok(create_api_with_meter(
                "openai/management/videos",
                "openai.video",
                ResourceType::Video,
                RoutingCapability::Video,
                "video",
                BillingMeter::VideoOutputSecond,
            ));
        }
        return Ok(api(
            "openai/management/videos",
            "openai.video",
            ResourceType::Video,
            RoutingCapability::Video,
        ));
    }
    if method == Method::POST && path == "/v1/videos/generations" {
        // The response is a video object read back through
        // `GET /v1/videos/{id}` (a `video` lookup). Record the same `video`
        // binding as `POST /v1/videos` so the follow-up read cannot fall back
        // to another pooled account (串号).
        return Ok(OpenAiRouteSpec {
            meter: Some(BillingMeter::VideoResult),
            ..create_model_optional_api(
                "openai/model/videos/generations",
                "openai.videos.generations",
                ResourceType::Video,
                RoutingCapability::Video,
                "video",
            )
        });
    }
    // 二次创作（编辑 / 延长 / remix）同样产出新视频，按秒计价；素材类端点
    // （`/v1/videos/characters`）不产出视频，仍按请求计费。
    //
    // 三个臂分开写而不是一个 `path == a || path == b || ends_with(c)` 的复合
    // 条件：`tools/check-cloudrouter-ai-routing-consistency.mjs` 逐臂解析谓词
    // 形状，复合析取它无法建模，会直接判红（"extend the gate instead of
    // leaving them unchecked"）。分开写既让门禁可评估，也让每个端点各自有臂。
    if method == Method::POST && path == "/v1/videos/edits" {
        return Ok(create_api_with_meter(
            "openai/management/videos",
            "openai.video",
            ResourceType::Video,
            RoutingCapability::Video,
            "video",
            BillingMeter::VideoOutputSecond,
        ));
    }
    if method == Method::POST && path == "/v1/videos/extensions" {
        return Ok(create_api_with_meter(
            "openai/management/videos",
            "openai.video",
            ResourceType::Video,
            RoutingCapability::Video,
            "video",
            BillingMeter::VideoOutputSecond,
        ));
    }
    if method == Method::POST && path.starts_with("/v1/videos/") && path.ends_with("/remix") {
        return Ok(create_api_with_meter(
            "openai/management/videos",
            "openai.video",
            ResourceType::Video,
            RoutingCapability::Video,
            "video",
            BillingMeter::VideoOutputSecond,
        ));
    }
    // A Sora character is a reusable asset, not a rendered video: creating,
    // reading or deleting one never pins a video task, so it stays on the
    // primary account. (It is checked before the video lookup arm below so
    // `/v1/videos/characters/{id}` is not mistaken for a video id.)
    if path.starts_with("/v1/videos/characters") {
        return Ok(api(
            "openai/management/videos",
            "openai.video",
            ResourceType::Video,
            RoutingCapability::Video,
        ));
    }
    if path.starts_with("/v1/videos/") {
        // Video create/edits/extensions/remix above are `CreateThenSticky` on
        // the `video` object: the video lives on the account that created it.
        // The read/query/content/delete arms must look the object up on that
        // same account — `PrimaryAccount` polling would ask the default account
        // for another account's video and every poll would 404 while the task
        // was still running. This mirrors the lookup stickiness used by the
        // other async OpenAI resources (`response`, `batch`, `file`, ...).
        return Ok(lookup_api(
            "openai/management/videos",
            "openai.video",
            ResourceType::Video,
            RoutingCapability::Video,
            "video",
        ));
    }
    if method == Method::POST && path == "/v1/realtime/client_secrets" {
        // Realtime client-secret minting. The durable realtime session surface
        // (`POST /v1/realtime/sessions`) is routed through the media pipeline,
        // but secret minting is a locally-answered management operation with no
        // upstream route account — the contract publishes it as a `501`
        // surface, which `apply_gateway_dispatch_defaults` synthesises.
        return Ok(api(
            "openai/management/realtime",
            "openai.realtime",
            ResourceType::RealtimeSession,
            RoutingCapability::Network,
        ));
    }
    if path == "/v1/realtime/calls"
        || path == "/v1/realtime/translations"
        || path == "/v1/realtime/sessions"
        || path == "/v1/realtime/transcription_sessions"
    {
        return Ok(sticky_model(
            "openai/model/realtime",
            "openai.realtime",
            ResourceType::RealtimeSession,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
            "realtime_session",
        ));
    }
    if path.starts_with("/v1/realtime/calls/") {
        return Ok(lookup_api(
            "openai/management/realtime",
            "openai.realtime",
            ResourceType::RealtimeSession,
            RoutingCapability::Network,
            "realtime_session",
        ));
    }

    // API-key relay recharge surface (`/v1/recharge/*`).
    //
    // These four operations are published by the Open API contract and mounted
    // by `api::open_recharge_router`, which serves them from concrete axum
    // routes. They are deliberately *not* gateway-dispatched: `handle_invocation`
    // rejects a caught request with `not_found_response()` (404) as soon as this
    // classifier declines it, so the gateway fallback only has to step aside.
    // Declining them therefore costs nothing — but failing to claim them here
    // made `tools/check-cloudrouter-ai-routing-consistency.mjs` report four
    // published `/v1` paths the classifier cannot classify, which is exactly the
    // signal that detects a genuinely dead ingress.
    //
    // The arms are method-and-path exact. They must stay that way: `/v1/recharge`
    // is not a vendor namespace, and widening them to a prefix would claim paths
    // the contract does not publish.
    if method == Method::GET && path == "/v1/recharge/balance" {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::GET && path == "/v1/recharge/options" {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::POST && path == "/v1/recharge/orders" {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::GET && path.starts_with("/v1/recharge/orders/") {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::POST && path == "/v1/recharge/coupons/redeem" {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::GET && path == "/v1/recharge/subscriptions/plans" {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::POST && path == "/v1/recharge/subscriptions/orders" {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }
    if method == Method::GET && path.starts_with("/v1/recharge/subscriptions/orders/") {
        return Ok(free_endpoint(
            "openai/management/recharge",
            "openai.recharge",
            RoutingCapability::Network,
        ));
    }

    Err(InvocationError::new(
        InvocationErrorKind::ResourceClassification,
        format!("unsupported OpenAI-compatible route: {} {}", method, path),
    ))
}

fn model(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    meter: BillingMeter,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        route_key,
        api_code,
        resource_type,
        capability,
        model_requirement: AiRouteModelRequirement::Required,
        meter: Some(meter),
        billing_mode: ClassifiedBillingMode::Composite,
        strategy: AiRouteStrategy::StatelessFailover,
        sticky_object_type: None,
        sticky_scope: ClassifiedStickyScope::None,
        billing_model: None,
        billing_catalog_key: None,
    }
}

fn model_optional(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    meter: BillingMeter,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        model_requirement: AiRouteModelRequirement::Optional,
        ..model(route_key, api_code, resource_type, capability, meter)
    }
}

fn sticky_model(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    meter: BillingMeter,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        strategy: AiRouteStrategy::CreateThenSticky,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: ClassifiedStickyScope::ObjectCreate,
        ..model(route_key, api_code, resource_type, capability, meter)
    }
}

fn api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        route_key,
        api_code,
        resource_type,
        capability,
        model_requirement: AiRouteModelRequirement::Ignored,
        meter: Some(BillingMeter::ApiRequest),
        billing_mode: ClassifiedBillingMode::ApiRequest,
        strategy: AiRouteStrategy::PrimaryAccount,
        sticky_object_type: None,
        sticky_scope: ClassifiedStickyScope::None,
        billing_model: None,
        billing_catalog_key: None,
    }
}

fn create_api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        strategy: AiRouteStrategy::CreateThenSticky,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: ClassifiedStickyScope::ObjectCreate,
        ..api(route_key, api_code, resource_type, capability)
    }
}

/// Management surface whose per-request rate is published on a dedicated
/// catalog tool SKU rather than on the route key (vector-store search).
fn api_with_billing_model(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    billing_model: &'static str,
    billing_catalog_key: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        billing_model: Some(billing_model),
        billing_catalog_key: Some(billing_catalog_key),
        ..api(route_key, api_code, resource_type, capability)
    }
}

fn create_api_with_meter(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    sticky_object_type: &'static str,
    meter: BillingMeter,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        meter: Some(meter),
        ..create_api(
            route_key,
            api_code,
            resource_type,
            capability,
            sticky_object_type,
        )
    }
}

fn create_model_optional_api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        model_requirement: AiRouteModelRequirement::Optional,
        ..create_api(
            route_key,
            api_code,
            resource_type,
            capability,
            sticky_object_type,
        )
    }
}

fn lookup_api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        strategy: AiRouteStrategy::LookupSticky,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: ClassifiedStickyScope::ObjectLookup,
        ..api(route_key, api_code, resource_type, capability)
    }
}

fn create_composite_api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    meter: BillingMeter,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        strategy: AiRouteStrategy::CreateThenSticky,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: ClassifiedStickyScope::ObjectCreate,
        model_requirement: AiRouteModelRequirement::Optional,
        meter: Some(meter),
        billing_mode: ClassifiedBillingMode::Composite,
        ..api(route_key, api_code, resource_type, capability)
    }
}

fn lookup_composite_api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    meter: BillingMeter,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        strategy: AiRouteStrategy::LookupSticky,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: ClassifiedStickyScope::ObjectLookup,
        model_requirement: AiRouteModelRequirement::Ignored,
        meter: Some(meter),
        billing_mode: ClassifiedBillingMode::Composite,
        ..api(route_key, api_code, resource_type, capability)
    }
}

fn parent_composite_api(
    route_key: &'static str,
    api_code: &'static str,
    resource_type: ResourceType,
    capability: RoutingCapability,
    meter: BillingMeter,
    sticky_object_type: &'static str,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        strategy: AiRouteStrategy::ParentSticky,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: ClassifiedStickyScope::ParentLookup,
        model_requirement: AiRouteModelRequirement::Optional,
        meter: Some(meter),
        billing_mode: ClassifiedBillingMode::Composite,
        ..api(route_key, api_code, resource_type, capability)
    }
}

fn free_endpoint(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
) -> OpenAiRouteSpec {
    OpenAiRouteSpec {
        route_key,
        api_code,
        resource_type: ResourceType::FreeEndpoint,
        capability,
        model_requirement: AiRouteModelRequirement::Ignored,
        meter: None,
        billing_mode: ClassifiedBillingMode::Free,
        strategy: AiRouteStrategy::PrimaryAccount,
        sticky_object_type: None,
        sticky_scope: ClassifiedStickyScope::None,
        billing_model: None,
        billing_catalog_key: None,
    }
}

fn object_id_for(
    scope: ClassifiedStickyScope,
    object_type: Option<&str>,
    path: &str,
) -> Option<String> {
    match scope {
        ClassifiedStickyScope::ObjectLookup => object_id_from_path(path, object_type),
        _ => None,
    }
}

fn parent_object_id_for(scope: ClassifiedStickyScope, path: &str) -> Option<String> {
    match scope {
        ClassifiedStickyScope::ParentLookup => nth_path_segment(path, 2),
        _ => None,
    }
}

fn object_id_from_path(path: &str, object_type: Option<&str>) -> Option<String> {
    let segments = path_segments(path);
    if let Some(marker) = object_type.and_then(object_type_marker) {
        if let Some(index) = segments.iter().position(|segment| *segment == marker) {
            if let Some(value) = segments.get(index + 1) {
                return non_empty_segment(value);
            }
        }
    }
    nth_path_segment(path, 2)
}

fn object_type_marker(object_type: &str) -> Option<&'static str> {
    match object_type {
        "file" => Some("files"),
        "response" => Some("responses"),
        "upload" => Some("uploads"),
        "thread" => Some("threads"),
        "assistant" => Some("assistants"),
        "vector_store" => Some("vector_stores"),
        "batch" => Some("batches"),
        "conversation" => Some("conversations"),
        "container" => Some("containers"),
        "realtime_session" => Some("calls"),
        "audio_voice_consent" => Some("voice_consents"),
        _ => None,
    }
}

fn parent_resource_type_for(
    scope: ClassifiedStickyScope,
    resource_type: ResourceType,
) -> Option<ResourceType> {
    matches!(scope, ClassifiedStickyScope::ParentLookup).then_some(resource_type)
}

fn path_segments(path: &str) -> Vec<&str> {
    path.trim_matches('/')
        .split('/')
        .filter(|segment| !segment.trim().is_empty())
        .collect()
}

fn nth_path_segment(path: &str, index: usize) -> Option<String> {
    path_segments(path)
        .get(index)
        .and_then(|value| non_empty_segment(value))
}

fn non_empty_segment(value: &str) -> Option<String> {
    let value = value.trim();
    (!value.is_empty()).then(|| value.to_owned())
}
