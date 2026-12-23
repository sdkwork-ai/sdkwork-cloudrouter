use std::cmp::Reverse;
use std::collections::BTreeMap;

use crate::domain::{
    has_text, AiRouteFailureStrategy, AiRouteModelRequirement, AiRouteStrategy, BillingMeter,
    RoutingCapability, UpstreamAccountRoute,
};
use crate::ports::PricingCatalog;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AiRouteTaxonomyEntry {
    pub route_key: &'static str,
    pub api_code: &'static str,
    pub capability: RoutingCapability,
    pub billing_meter: BillingMeter,
    pub model_requirement: AiRouteModelRequirement,
    pub route_strategy: AiRouteStrategy,
    pub failure_strategy: AiRouteFailureStrategy,
    pub sticky_object_type: Option<&'static str>,
    pub sticky_scope: Option<&'static str>,
}

impl AiRouteTaxonomyEntry {
    pub fn routes_model_when_present(&self) -> bool {
        self.model_requirement.routes_model_when_present()
    }

    pub fn permits_missing_model(&self) -> bool {
        self.model_requirement.permits_missing_model()
    }
}

#[derive(Debug, Clone)]
pub struct AiRoutingIndex {
    routes: Vec<UpstreamAccountRoute>,
    group_binding_count: usize,
    by_group_api: BTreeMap<(i64, String), Vec<usize>>,
}

pub fn builtin_ai_route_taxonomy() -> &'static [AiRouteTaxonomyEntry] {
    BUILTIN_AI_ROUTE_TAXONOMY
}

pub fn find_builtin_ai_route(route_key: &str) -> Option<&'static AiRouteTaxonomyEntry> {
    let normalized = normalize_route_key(route_key);
    BUILTIN_AI_ROUTE_TAXONOMY
        .iter()
        .find(|route| normalize_route_key(route.route_key) == normalized)
}

impl AiRoutingIndex {
    pub fn compile<C: PricingCatalog>(catalog: &C) -> Self {
        Self::from_upstream_account_routes(catalog.list_upstream_account_routes())
    }

    pub fn from_upstream_account_routes(routes: Vec<UpstreamAccountRoute>) -> Self {
        let mut group_binding_count = 0;
        let mut by_group_api = BTreeMap::<(i64, String), Vec<usize>>::new();
        for (index, route) in routes.iter().enumerate() {
            for binding in &route.account_group_bindings {
                group_binding_count += 1;
                if binding.api_scope.is_empty() {
                    by_group_api
                        .entry((binding.account_group_id, "*".to_owned()))
                        .or_default()
                        .push(index);
                } else {
                    for api_scope in &binding.api_scope {
                        by_group_api
                            .entry((
                                binding.account_group_id,
                                normalize_api_scope_value(api_scope),
                            ))
                            .or_default()
                            .push(index);
                    }
                }
            }
        }

        for indexes in by_group_api.values_mut() {
            indexes.sort_unstable();
            indexes.dedup();
        }

        Self {
            routes,
            group_binding_count,
            by_group_api,
        }
    }

    pub fn matching_accounts(
        &self,
        group_id: i64,
        api_code: &str,
        capability: RoutingCapability,
        _catalog_key: Option<&str>,
        _requested_model: Option<&str>,
    ) -> Vec<UpstreamAccountRoute> {
        let api_scope_keys = [api_code];

        if self.group_binding_count == 0 {
            return sorted_callable_routes(
                self.routes
                    .iter()
                    .filter(|route| account_route_is_callable(route))
                    .cloned()
                    .collect(),
            );
        }

        let mut candidate_indexes = self
            .by_group_api
            .get(&(group_id, normalize_api_scope_value(api_code)))
            .into_iter()
            .chain(self.by_group_api.get(&(group_id, "*".to_owned())))
            .flat_map(|indexes| indexes.iter().copied())
            .collect::<Vec<_>>();
        candidate_indexes.sort_unstable();
        candidate_indexes.dedup();

        let candidates = candidate_indexes
            .into_iter()
            .filter_map(|index| self.routes.get(index))
            .filter(|route| account_route_is_callable(route))
            .filter_map(|route| {
                let matched_bindings = route
                    .account_group_bindings
                    .iter()
                    .filter(|binding| {
                        binding.account_group_id == group_id
                            && binding_matches_api_scope(
                                binding.api_scope.as_slice(),
                                &api_scope_keys,
                            )
                            && binding_matches_capability(
                                binding.capabilities.as_slice(),
                                capability,
                            )
                    })
                    .collect::<Vec<_>>();
                best_binding_sort_key(matched_bindings).map(|sort_key| (sort_key, route.clone()))
            })
            .collect::<Vec<_>>();

        sorted_bound_routes(candidates)
    }
}

const BUILTIN_AI_ROUTE_TAXONOMY: &[AiRouteTaxonomyEntry] = &[
    model(
        "openai.responses",
        "openai.responses",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    sticky_optional(
        "openai.conversations",
        "openai.conversations",
        RoutingCapability::Chat,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Optional,
        "conversation",
    ),
    model(
        "openai.chat_completions",
        "openai.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "openai.completions",
        "openai.completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "openai.embeddings",
        "openai.embeddings",
        RoutingCapability::Embedding,
        BillingMeter::EmbeddingInputToken,
    ),
    model(
        "openai.images",
        "openai.images",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "openai.images.generations",
        "openai.images.generations",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "openai.images.edits",
        "openai.images.edits",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "openai.images.variations",
        "openai.images.variations",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "openai.audio",
        "openai.audio",
        RoutingCapability::Audio,
        BillingMeter::SttAudioMinute,
    ),
    model(
        "openai.audio.transcriptions",
        "openai.audio.transcriptions",
        RoutingCapability::Audio,
        BillingMeter::SttAudioMinute,
    ),
    model(
        "openai.audio.translations",
        "openai.audio.translations",
        RoutingCapability::Audio,
        BillingMeter::SttAudioMinute,
    ),
    model(
        "openai.audio.speech",
        "openai.audio.speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    sticky_model(
        "openai.realtime",
        "openai.realtime",
        RoutingCapability::Audio,
        BillingMeter::SttAudioMinute,
        "realtime_session",
    ),
    sticky_model(
        "openai.video",
        "openai.video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video",
    ),
    // The OpenAI-compatible video-generation face returns a video object that
    // is read back through `GET /v1/videos/{id}` (a `video` sticky lookup).
    // Creating here must record the same `video` binding as `POST /v1/videos`,
    // otherwise the follow-up read falls back to a pooled account and can
    // address another account's video (串号).
    media_task(
        "openai.videos.generations",
        "openai.videos.generations",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video",
    ),
    sticky_optional(
        "openai.files",
        "openai.files",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Ignored,
        "file",
    ),
    sticky_optional(
        "openai.uploads",
        "openai.uploads",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Ignored,
        "upload",
    ),
    sticky_optional(
        "openai.batches",
        "openai.batches",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Ignored,
        "batch",
    ),
    account(
        "openai.models",
        "openai.models",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    account(
        "openai.moderations",
        "openai.moderations",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    sticky_optional(
        "openai.assistants",
        "openai.assistants",
        RoutingCapability::Chat,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Optional,
        "assistant",
    ),
    sticky_optional(
        "openai.threads",
        "openai.threads",
        RoutingCapability::Chat,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Optional,
        "thread",
    ),
    sticky_optional(
        "openai.vector_stores",
        "openai.vector_stores",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Ignored,
        "vector_store",
    ),
    sticky_optional(
        "openai.chatkit.sessions",
        "openai.chatkit.sessions",
        RoutingCapability::Chat,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Optional,
        "chatkit_session",
    ),
    sticky_optional(
        "openai.containers",
        "openai.containers",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Ignored,
        "container",
    ),
    model(
        "openai_compatible.responses",
        "openai.responses",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "openai_compatible.chat_completions",
        "openai.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "openai_compatible.embeddings",
        "openai.embeddings",
        RoutingCapability::Embedding,
        BillingMeter::EmbeddingInputToken,
    ),
    model(
        "openai_compatible.images.generations",
        "openai.images.generations",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "openai_compatible.images.edits",
        "openai.images.edits",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "openai_compatible.audio.transcriptions",
        "openai.audio.transcriptions",
        RoutingCapability::Audio,
        BillingMeter::SttAudioMinute,
    ),
    model(
        "openai_compatible.audio.speech",
        "openai.audio.speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    sticky_model(
        "openai.codex.responses",
        "openai.codex.responses",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
        "codex_response",
    ),
    sticky_optional(
        "anthropic.claude_code",
        "anthropic.claude_code",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
        AiRouteModelRequirement::Required,
        "claude_code_session",
    ),
    model(
        "anthropic.messages",
        "anthropic.messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    account(
        "anthropic.files",
        "anthropic.files",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    account(
        "anthropic.message_batches",
        "anthropic.message_batches",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    account(
        "anthropic.count_tokens",
        "anthropic.count_tokens",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // Anthropic Messages served by vendors other than Anthropic itself.
    //
    // These vendors publish an Anthropic-compatible endpoint at their own base
    // URL (the catalog records it under
    // `models/<vendor>/<region>/vendor.json -> protocolBaseUrls.anthropic_messages`),
    // so a caller pointing Claude Code at `https://api.deepseek.com/anthropic`
    // reaches the same `/v1/messages` wire path. The gateway publishes that
    // through the `/anthropic/` namespace, and each vendor needs its own route
    // because the classification must land on a meter; without these entries
    // the classifier's synthesized key (`<vendor>.messages`) matches nothing and
    // the request fails closed with `meter: None` even though the account, the
    // credential, the group membership and the resource grant are all present.
    model(
        "alibaba.anthropic_messages",
        "alibaba.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "baidu.anthropic_messages",
        "baidu.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "bytedance.anthropic_messages",
        "bytedance.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "deepseek.anthropic_messages",
        "deepseek.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "meituan.anthropic_messages",
        "meituan.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "minimax.anthropic_messages",
        "minimax.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "moonshot.anthropic_messages",
        "moonshot.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "stepfun.anthropic_messages",
        "stepfun.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "tencent.anthropic_messages",
        "tencent.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "xiaomi.anthropic_messages",
        "xiaomi.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "zhipu.anthropic_messages",
        "zhipu.anthropic_messages",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "gemini.generate_content",
        "gemini.generate_content",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    account(
        "gemini.files",
        "gemini.files",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    account(
        "gemini.cached_contents",
        "gemini.cached_contents",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    account(
        "gemini.count_tokens",
        "gemini.count_tokens",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    model(
        "gemini.stream_generate_content",
        "gemini.stream_generate_content",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "gemini.embed_content",
        "gemini.embed_content",
        RoutingCapability::Embedding,
        BillingMeter::EmbeddingInputToken,
    ),
    model(
        "gemini.batch_embed_contents",
        "gemini.batch_embed_contents",
        RoutingCapability::Embedding,
        BillingMeter::EmbeddingInputToken,
    ),
    sticky_model(
        "gemini.live",
        "gemini.live",
        RoutingCapability::Audio,
        BillingMeter::SttAudioMinute,
        "live_session",
    ),
    model(
        "gemini.image_generation",
        "gemini.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    sticky_model(
        "gemini.video_generation",
        "gemini.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    model(
        "gemini.nano_banana.image_generation",
        "gemini.nano_banana.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    media_task(
        "kling.text_to_video",
        "kling.text_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "kling.image_to_video",
        "kling.image_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "kling.image_generation",
        "kling.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    task_poll(
        "kling.task_query",
        "kling.task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "jimeng.image_generation",
        "jimeng.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    media_task(
        "jimeng.video_generation",
        "jimeng.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "jimeng.task_query",
        "jimeng.task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // ByteDance's catalog surface is Volcengine Ark, whose `doubao-seedance-*`
    // video and `doubao-seedream-*` image families bind here. These are separate
    // routes from `jimeng.*` because the two surfaces are different hosts with
    // different paths; folding them (as the old `"bytedance" | "jimeng"`
    // descriptor arm did) left every seedance model carrying a `jimeng.*` api
    // code while the request dialled an Ark path.
    media_task(
        "bytedance.image_generation",
        "bytedance.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    media_task(
        "bytedance.video_generation",
        "bytedance.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "bytedance.task_query",
        "bytedance.task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "volcengine.image_generation",
        "volcengine.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    media_task(
        "volcengine.video_generation",
        "volcengine.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "volcengine.task_query",
        "volcengine.task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "minimax.music_generation",
        "minimax.music_generation",
        RoutingCapability::Music,
        BillingMeter::MusicOutputSecond,
        "music_task",
    ),
    // MiniMax speech synthesis (`POST /v1/t2a_v2`, Speech 2.x): a synchronous
    // call that answers hex-encoded audio plus `usage_characters`, so it bills
    // per input character like the other TTS routes.
    account(
        "minimax.text_to_speech",
        "minimax.text_to_speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    // MiniMax's media surface is three different protocols, not one:
    // image generation is a synchronous `POST /v1/image_generation`, video
    // generation submits a task (`POST /v1/video_generation`), and the result is
    // read back through `GET /v1/query/video_generation?task_id=` followed by
    // `GET /v1/files/retrieve?file_id=` for the download URL. The video family
    // declares `apiFormat = vendor_native` in the catalog; the image family
    // declares `openai_compatible`, so `minimax.image_generation` is declared for
    // the published door and no model binds to it.
    model(
        "minimax.image_generation",
        "minimax.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    media_task(
        "minimax.video_generation",
        "minimax.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "minimax.video_generation_task_query",
        "minimax.video_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // The second half of MiniMax's asynchronous video flow: the query answers a
    // `file_id`, and only this endpoint turns it into a download URL. Without it
    // a caller can submit and poll a task but can never fetch the video.
    task_poll(
        "minimax.video_file_retrieve",
        "minimax.video_file_retrieve",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "vidu.reference_to_image",
        "vidu.reference_to_image",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    // Runway serves every image model from `POST /v1/text_to_image` and
    // discriminates them by the body's `model` field, so the model requirement
    // is Optional (absent `model` the account's default is used) and the result
    // arrives asynchronously through `/v1/tasks/{id}`.
    media_task(
        "runway.image_generation",
        "runway.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    // Runway's video surface is two unified endpoints, not one: every model in
    // the catalog's Runway family answers `POST /v1/text_to_video` and
    // `POST /v1/image_to_video` (the model ids the catalog carries —
    // `gen4.5`, `kling3.0_pro`, `seedance2`, `veo3.1`, `wan3`, ... — appear in
    // both endpoints' `model` enums), and both return `{id, estimatedCost}` to
    // be polled through `/v1/tasks/{id}`.
    //
    // `text_to_video` is the *bound* one: a text prompt is the minimum viable
    // request, so binding the generic video surface to it cannot force every
    // model to require an input image. `image_to_video` is an explicit-entry
    // surface, the same shape as `kling.image_to_video`, because the binding
    // carries no generation-mode field.
    media_task(
        "runway.text_to_video",
        "runway.text_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "runway.image_to_video",
        "runway.image_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "runway.task_query",
        "runway.task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // Stability names the model in the trailing path segment
    // (`/v2beta/stable-image/generate/{core,ultra,sd3}`) and answers
    // synchronously, so there is no task-poll route to register.
    model(
        "stability_ai.image_generation",
        "stability_ai.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    // FLUX takes the model in the path (`POST /v1/{model}`) and returns a
    // `polling_url`; `/v1/get_result?id=` is the documented result route.
    media_task(
        "black_forest_labs.image_generation",
        "black_forest_labs.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    // FLUX 3 video (`POST /v1/flux-3-video` per docs.bfl.ml): the vendor's
    // first video-capable model, asynchronous like the image surface — the
    // submit answers a record with a `polling_url` and the shared
    // `GET /v1/get_result?id=` poll returns the state and the video URL.
    // Without this route the catalog's `vendor_native` flux-3 video model
    // bound to `openai.video` (`POST /v1/videos`), a path BFL does not serve.
    media_task(
        "black_forest_labs.video_generation",
        "black_forest_labs.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "black_forest_labs.task_query",
        "black_forest_labs.task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "vidu.start_end_to_video",
        "vidu.start_end_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    // Vidu's three primary video surfaces. The official contract publishes them
    // (`POST /vidu/ent/v2/{text2video,img2video,reference2video}`) and
    // `sdkwork-generations` calls them through `videos_vidu()`, but the
    // taxonomy named no route for any of them: three published, mounted,
    // actively-called operations that died in `classify_request` as
    // `ResourceClassification` and surfaced as a 404. The naming is the
    // catalog's generation-mode vocabulary (`text_to_video` / `image_to_video` /
    // `reference_to_video`), so `video_generation_mode_for_api_code` in
    // `catalog.rs` resolves the pricing mode by suffix with no override entry.
    media_task(
        "vidu.text_to_video",
        "vidu.text_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "vidu.image_to_video",
        "vidu.image_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "vidu.reference_to_video",
        "vidu.reference_to_video",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    // The task-poll face for the three surfaces above:
    // `GET /vidu/ent/v2/tasks/{task_id}/creations`. It is a read-only query
    // face, so it bills as an account request like every other `*.task_query`.
    task_poll(
        "vidu.video_task_query",
        "vidu.video_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // The Veo long-running operation poll face:
    // `GET /v1beta/models/{model}/operations/{operation_id}`. `gemini.video_
    // generation` answers with an operation name and every subsequent poll
    // reads it back; without this route the poll fails closed with
    // "no upstream account routes are configured" even though the create
    // dispatch succeeded. Read-only query face, billed as an account request
    // like every other `*.task_query`.
    task_poll(
        "gemini.video_task_query",
        "gemini.video_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    sticky_lookup(
        "elevenlabs.text_to_speech",
        "elevenlabs.text_to_speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
        "voice",
    ),
    account(
        "elevenlabs.sound_generation",
        "elevenlabs.sound_generation",
        RoutingCapability::Audio,
        BillingMeter::ApiRequest,
    ),
    // Instant voice cloning (`POST /v1/voices/add`) is a one-time setup for a
    // voice the customer then pays to synthesize. The vendor bills voice slots
    // rather than per call, so this is a management surface priced at zero and
    // released through `provider_native_management_is_free`; the revenue meter
    // stays on `elevenlabs.text_to_speech`.
    // A cloned voice (`voice_id`) lives on the account that created it, so the
    // clone records a `voice` binding and later synthesis with that voice id
    // resolves the owning account. Built-in voices have no binding and fall
    // back to regular account routing.
    sticky_optional(
        "elevenlabs.voices_add",
        "elevenlabs.voices_add",
        RoutingCapability::Audio,
        BillingMeter::ApiRequest,
        AiRouteModelRequirement::Ignored,
        "voice",
    ),
    // Eleven Music (`POST /v1/music`) renders a track from a prompt or a
    // composition plan, so it bills per output second like the other music
    // vendors. `media_task` keeps the model requirement optional: the endpoint
    // also accepts a `composition_plan` instead of a `prompt`.
    media_task(
        "elevenlabs.music_generation",
        "elevenlabs.music_generation",
        RoutingCapability::Music,
        BillingMeter::MusicOutputSecond,
        "music_task",
    ),
    account(
        "volcengine.speech",
        "volcengine.speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    media_task(
        "suno.music_generation",
        "suno.music_generation",
        RoutingCapability::Music,
        BillingMeter::MusicOutputSecond,
        "music_task",
    ),
    // The *generic* music surface `model_catalog_import::model_endpoint_descriptor`
    // binds every `primaryCapability = "music"` catalog model to. It sits next to
    // the vendor-native `suno.music_generation` arm deliberately: `suno.music`
    // (declared in `data/ai-routing/resources/vendor-native-resources.json`) is
    // the vendor-agnostic fallback the OpenAI-compatible surface routes music
    // through, while `suno.music_generation` is Suno's own protocol. A route
    // code that exists in the seed but not here is unreachable by construction
    // and answers 50201, which the ai-routing consistency gate rejects.
    media_task(
        "suno.music",
        "suno.music",
        RoutingCapability::Music,
        BillingMeter::MusicOutputSecond,
        "music_task",
    ),
    // Sound effects (音效).
    //
    // The catalog carries `primaryCapability = "sfx"` models for four vendors
    // (`elevenlabs/eleven_text_to_sound_v2`, `kuaishou/kling-sound-{t2a,v2a}`,
    // `stability_ai/stable-audio-2.5-sfx`, `vidu/audio1.0-{text2audio,timing2audio}`)
    // and the price book already rates them under `sfx_result` on
    // `sound.generate`. What was missing was the endpoint they bind to:
    // `model_endpoint_descriptor` had no `"sfx"` arm, so every one of those
    // models fell through to the generic chat branch and was bound to
    // `openai.chat_completions`. This arm gives the capability a real
    // vendor-native endpoint, and this route is what makes it reachable —
    // a route code declared in the seed but absent here answers 50201.
    // Generic sound-effect fallback. Every catalog audio vendor now has its own
    // arm, so no model reaches this code today; it stays declared because
    // `model_sfx_endpoint_descriptor` returns it for a vendor without an arm,
    // and a seeded endpoint with no taxonomy route would fail closed.
    media_task(
        "sfx.sound",
        "sfx.sound",
        RoutingCapability::Audio,
        BillingMeter::SfxResult,
        "audio_task",
    ),
    // Sound effects are per-vendor routes, not one shared code: each vendor
    // publishes its own audio endpoint, and a single `sfx.sound` code could not
    // name more than one of them (and could not be granted or priced per
    // vendor). Kling serves text-to-audio and video-to-audio; Vidu serves
    // text2audio and timing2audio.
    media_task(
        "kling.text_to_audio",
        "kling.text_to_audio",
        RoutingCapability::Audio,
        BillingMeter::SfxResult,
        "audio_task",
    ),
    media_task(
        "kling.video_to_audio",
        "kling.video_to_audio",
        RoutingCapability::Audio,
        BillingMeter::SfxResult,
        "audio_task",
    ),
    task_poll(
        "kling.audio_task_query",
        "kling.audio_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "vidu.text_to_audio",
        "vidu.text_to_audio",
        RoutingCapability::Audio,
        BillingMeter::SfxResult,
        "audio_task",
    ),
    media_task(
        "vidu.timing_to_audio",
        "vidu.timing_to_audio",
        RoutingCapability::Audio,
        BillingMeter::SfxResult,
        "audio_task",
    ),
    // Stability AI serves both its sound-effect and its music models from one
    // synchronous endpoint (`POST /v2beta/audio/stable-audio-2/text-to-audio`,
    // `model` selects stable-audio-2 / 2.5 / 3.0). One route code therefore
    // serves both model families and bills per generated result; publishing two
    // codes on one path would leave one of them unreachable by classification.
    account(
        "stability_ai.audio",
        "stability_ai.audio",
        RoutingCapability::Audio,
        BillingMeter::SfxResult,
    ),
    media_task(
        "kling.avatar",
        "kling.avatar",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "kling.motion_control",
        "kling.motion_control",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "vidu.motion_sync",
        "vidu.motion_sync",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    task_poll(
        "suno.music_task_query",
        "suno.music_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // Vendor-native surfaces for the catalog vendors that reach the gateway
    // through their own OpenAI-compatible host.
    //
    // These vendors (`alibaba`, `baidu`, `deepseek`, `meituan`, `moonshot`,
    // `stepfun`, `tencent`, `xai`, `xiaomi`, `zhipu`, plus `luma_ai`,
    // `pixverse` and `mureka`) each ship a bundled official account whose
    // `official.<vendor>.full` resource group granted only the `vendor.<vendor>`
    // marker. A resource group that names no `api.*` resource produces no
    // resource entitlement, and `account_route_allows_api_resource` fails
    // closed for every request — so the account existed, the group existed, and
    // no request could ever reach it. The seed declares one api resource per
    // real vendor surface; these routes are what make each one addressable. A
    // route code present in the seed but absent here is unreachable by
    // construction and answers 50201, which the ai-routing consistency gate
    // rejects.
    //
    // Every arm uses `model` (synchronous, stateless failover) because none of
    // these hosts answers with a vendor task id the router polls; `mureka` and
    // `luma_ai`/`pixverse` are registered here too, and if a vendor later
    // documents asynchronous polling its arm should become `media_task`.
    model(
        "alibaba.chat_completions",
        "alibaba.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "alibaba.embeddings",
        "alibaba.embeddings",
        RoutingCapability::Embedding,
        BillingMeter::EmbeddingInputToken,
    ),
    sticky_model(
        "alibaba.image_generation",
        "alibaba.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    sticky_model(
        "alibaba.video_generation",
        "alibaba.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    // ByteDance Seed TTS 2.0 on the openspeech host (`POST
    // /api/v3/tts/unidirectional`, `X-Api-Resource-Id: seed-tts-2.0`): a
    // streaming synthesis that answers NDJSON frames of base64 audio. Billed
    // per input character like every other TTS route.
    account(
        "bytedance.speech",
        "bytedance.speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    // Qwen-Audio-TTS / CosyVoice on DashScope: a synchronous REST synthesis
    // (`POST /api/v1/services/audio/tts/SpeechSynthesizer`) that answers an audio
    // URL. Billed per input character like every other TTS route.
    account(
        "alibaba.speech",
        "alibaba.speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    model(
        "baidu.chat_completions",
        "baidu.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    // TypeSafe AI's System One decision surface (`POST /v1/systemone`).
    //
    // Jev is not a chat model: it takes a `state` plus a map of typed questions
    // (`Choice` / `Score` / `Noul`) and answers with typed decisions carrying
    // probabilities and a confidence value. The router therefore does not
    // translate anything — the body is passed through to TypeSafe verbatim —
    // and this entry exists so the path is *routable at all*: without it
    // `typesafe.systemone` would be an api code seeded in
    // `vendor-native-resources.json` with no taxonomy route, which
    // `find_builtin_ai_route` answers with no meter and
    // `AiRouteStrategy::StatelessFailClosed`, so billing preflight rejects
    // every request before a byte leaves the gateway.
    //
    // `RoutingCapability::Chat` is the honest family for it under the closed
    // capability vocabulary (`chat` / `image` / `audio` / `music` / `video` /
    // `embedding` / `rerank` / `network`): Jev is a text-in, structured-out
    // inference call on an LLM-family account, which is exactly what the `chat`
    // arm means for `baidu.chat_completions` above — the other vendor that
    // publishes a native chat-shaped surface. The meter is `LlmInputToken`
    // because TypeSafe prices input tokens only ($0.042 / 1M) and bills no
    // output tokens at all, so the catalog publishes a single `llm_input_token`
    // rate and no `llm_output_token` row.
    model(
        "typesafe.systemone",
        "typesafe.systemone",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "deepseek.chat_completions",
        "deepseek.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    // DeepSeek's standalone web tools, published on the `/v1` open-api ingress
    // (`POST /v1/tools/search`, `POST /v1/tools/fetch`) and answered by
    // DeepSeek's own search engine and page extractor.
    //
    // `account` is the honest shape: the caller sends no model, the vendor has
    // no model dimension for these APIs, and the upstream call is a plain
    // request/response. `BillingMeter::ApiRequest` matches DeepSeek's own
    // billing rule — 5 CNY per 1,000 **successful requests**, independent of
    // `count` and of the number of returned results — so the quantity is the
    // fixed request unit rather than a response-derived result count (which is
    // what `WebSearchCall` would meter and what DeepSeek explicitly does not
    // charge).
    //
    // Both routes live under the `deepseek` supplier: the search engine and the
    // page extractor are DeepSeek-hosted, so an account of any other supplier
    // cannot serve them. The default `official.deepseek.full` account group
    // grants both resources, and the classifier arms in
    // `openai_classifier::classify_openai_spec` name exactly these api codes.
    account(
        "deepseek.web_search",
        "deepseek.web_search",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    account(
        "deepseek.web_fetch",
        "deepseek.web_fetch",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    sticky_model(
        "luma_ai.video_generation",
        "luma_ai.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    model(
        "meituan.chat_completions",
        "meituan.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "moonshot.chat_completions",
        "moonshot.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    sticky_model(
        "mureka.music_generation",
        "mureka.music_generation",
        RoutingCapability::Music,
        BillingMeter::MusicOutputSecond,
        "music_task",
    ),
    sticky_model(
        "pixverse.video_generation",
        "pixverse.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    model(
        "stepfun.chat_completions",
        "stepfun.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "tencent.chat_completions",
        "tencent.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "xai.chat_completions",
        "xai.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    sticky_model(
        "xai.image_generation",
        "xai.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    sticky_model(
        "xai.video_generation",
        "xai.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    // Grok Imagine video is asynchronous: the generation call answers a
    // `request_id`, and only `GET /v1/videos/{request_id}` returns the state and
    // the produced video URL. The poll is its own declared route so a caller
    // that submitted a task can collect it.
    task_poll(
        "xai.video_generation_task_query",
        "xai.video_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    // The rest of xAI's published media surface, mirrored one door per official
    // endpoint: image edit, the deferred-image poll that `deferred: true` answers
    // with, and the video edit / extension operations. None of them is bound by a
    // model (`primaryCapability` cannot name them); each is an explicit entry
    // point granted by `official.xai.full`.
    media_task(
        "xai.image_edit",
        "xai.image_edit",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    task_poll(
        "xai.image_generation_task_query",
        "xai.image_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    media_task(
        "xai.video_edit",
        "xai.video_edit",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    media_task(
        "xai.video_extension",
        "xai.video_extension",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    model(
        "xiaomi.chat_completions",
        "xiaomi.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "xiaomi.image_generation",
        "xiaomi.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
    ),
    model(
        "xiaomi.speech",
        "xiaomi.speech",
        RoutingCapability::Audio,
        BillingMeter::TtsInputCharacter,
    ),
    model(
        "xiaomi.video_generation",
        "xiaomi.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
    ),
    model(
        "zhipu.chat_completions",
        "zhipu.chat_completions",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
    ),
    model(
        "zhipu.embeddings",
        "zhipu.embeddings",
        RoutingCapability::Embedding,
        BillingMeter::EmbeddingInputToken,
    ),
    sticky_model(
        "zhipu.image_generation",
        "zhipu.image_generation",
        RoutingCapability::Image,
        BillingMeter::ImageResult,
        "image_task",
    ),
    sticky_model(
        "zhipu.video_generation",
        "zhipu.video_generation",
        RoutingCapability::Video,
        BillingMeter::VideoResult,
        "video_task",
    ),
    // Async task-poll surfaces. Each of these vendors submits a generation
    // task and then exposes the result behind a separate GET, so the poll is
    // its own routable endpoint rather than a path the create operation
    // answers. They are `account` routes like `kling.task_query` and
    // `suno.music_task_query`: the poll itself performs no generation, so it
    // meters as a plain API request.
    task_poll(
        "alibaba.video_generation_task_query",
        "alibaba.video_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    task_poll(
        "luma_ai.video_generation_task_query",
        "luma_ai.video_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    task_poll(
        "pixverse.video_generation_task_query",
        "pixverse.video_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    task_poll(
        "zhipu.video_generation_task_query",
        "zhipu.video_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
    task_poll(
        "mureka.music_generation_task_query",
        "mureka.music_generation_task_query",
        RoutingCapability::Network,
        BillingMeter::ApiRequest,
    ),
];

const fn model(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
) -> AiRouteTaxonomyEntry {
    AiRouteTaxonomyEntry {
        route_key,
        api_code,
        capability,
        billing_meter,
        model_requirement: AiRouteModelRequirement::Required,
        route_strategy: AiRouteStrategy::StatelessFailover,
        failure_strategy: AiRouteFailureStrategy::Failover,
        sticky_object_type: None,
        sticky_scope: None,
    }
}

const fn account(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
) -> AiRouteTaxonomyEntry {
    AiRouteTaxonomyEntry {
        route_key,
        api_code,
        capability,
        billing_meter,
        model_requirement: AiRouteModelRequirement::Ignored,
        route_strategy: AiRouteStrategy::PrimaryAccount,
        failure_strategy: AiRouteFailureStrategy::FailClosed,
        sticky_object_type: None,
        sticky_scope: None,
    }
}

const fn sticky_model(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
    sticky_object_type: &'static str,
) -> AiRouteTaxonomyEntry {
    sticky_optional(
        route_key,
        api_code,
        capability,
        billing_meter,
        AiRouteModelRequirement::Required,
        sticky_object_type,
    )
}

const fn media_task(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
    sticky_object_type: &'static str,
) -> AiRouteTaxonomyEntry {
    sticky_optional(
        route_key,
        api_code,
        capability,
        billing_meter,
        AiRouteModelRequirement::Optional,
        sticky_object_type,
    )
}

const fn sticky_optional(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
    model_requirement: AiRouteModelRequirement,
    sticky_object_type: &'static str,
) -> AiRouteTaxonomyEntry {
    AiRouteTaxonomyEntry {
        route_key,
        api_code,
        capability,
        billing_meter,
        model_requirement,
        route_strategy: AiRouteStrategy::CreateThenSticky,
        failure_strategy: AiRouteFailureStrategy::FailClosed,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: Some("object"),
    }
}

/// Async media task poll (`GET .../{task_id}`).
///
/// Metering is the same as `account(...)`: the poll performs no generation and
/// bills as a plain API request. Routing is not: the task lives on the account
/// that created it, so the poll resolves the shared `task` sticky binding that
/// every media task create writes (alongside its typed `*_task` binding). A
/// missing binding falls back to regular account routing, which keeps tasks
/// created before bindings existed pollable.
const fn task_poll(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
) -> AiRouteTaxonomyEntry {
    AiRouteTaxonomyEntry {
        route_key,
        api_code,
        capability,
        billing_meter,
        model_requirement: AiRouteModelRequirement::Ignored,
        route_strategy: AiRouteStrategy::LookupSticky,
        failure_strategy: AiRouteFailureStrategy::FailClosed,
        sticky_object_type: Some("task"),
        sticky_scope: Some("object"),
    }
}

/// Account-owned lookup for a resource created on one account, addressed by an
/// id in the request path (for example an ElevenLabs cloned `voice_id` used by
/// text-to-speech). A missing binding falls back to regular account routing so
/// vendor built-in resources still work.
const fn sticky_lookup(
    route_key: &'static str,
    api_code: &'static str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
    sticky_object_type: &'static str,
) -> AiRouteTaxonomyEntry {
    AiRouteTaxonomyEntry {
        route_key,
        api_code,
        capability,
        billing_meter,
        model_requirement: AiRouteModelRequirement::Ignored,
        route_strategy: AiRouteStrategy::LookupSticky,
        failure_strategy: AiRouteFailureStrategy::FailClosed,
        sticky_object_type: Some(sticky_object_type),
        sticky_scope: Some("object"),
    }
}

fn sorted_callable_routes(routes: Vec<UpstreamAccountRoute>) -> Vec<UpstreamAccountRoute> {
    let mut routes = routes;
    routes.sort_by_key(|route| route.account_id);
    routes
}

type BoundRouteCandidate = ((i32, Reverse<i32>, i64), UpstreamAccountRoute);

fn sorted_bound_routes(candidates: Vec<BoundRouteCandidate>) -> Vec<UpstreamAccountRoute> {
    let mut candidates = candidates;
    candidates.sort_by_key(|(sort_key, route)| (sort_key.0, sort_key.1, route.account_id));
    candidates
        .into_iter()
        .map(|(_sort_key, route)| route)
        .collect()
}

fn best_binding_sort_key<'a, I>(bindings: I) -> Option<(i32, Reverse<i32>, i64)>
where
    I: IntoIterator<Item = &'a crate::domain::UpstreamAccountGroupBinding>,
{
    bindings
        .into_iter()
        .map(|binding| {
            (
                binding.priority,
                Reverse(binding.weight),
                i64::from(binding.weight),
            )
        })
        .min()
}

fn binding_matches_api_scope(api_scope: &[String], api_scope_keys: &[&str]) -> bool {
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

fn api_scope_value_matches_key(scope: &str, key: &str) -> bool {
    let scope = normalize_api_scope_value(scope);
    let key = normalize_api_scope_value(key);
    if scope.is_empty() || key.is_empty() {
        return false;
    }
    scope == "*" || scope == "all" || scope == key
}

fn binding_matches_capability(capabilities: &[String], capability: RoutingCapability) -> bool {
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

fn capability_binding_codes(capability: RoutingCapability) -> &'static [&'static str] {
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

fn normalize_api_scope_value(value: &str) -> String {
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

fn normalize_route_key(value: &str) -> String {
    value
        .trim()
        .trim_matches('/')
        .to_ascii_lowercase()
        .replace(['/', ':', '-'], ".")
}

fn account_route_is_callable(route: &UpstreamAccountRoute) -> bool {
    has_text(route.base_url.as_deref()) && has_text(route.secret_ref.as_deref())
}
