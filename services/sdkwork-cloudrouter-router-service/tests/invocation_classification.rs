use axum::http::Method;
use sdkwork_cloudrouter_router_service::application::{
    BillingMode, InvocationBilling, InvocationClassificationRequest, InvocationResourceClassifier,
    InvocationRouting, InvocationSurface, OpenAiResourceClassifier,
    ProviderNativeResourceClassifier, ResourceType, StickyMode, StickyScope,
};
use sdkwork_cloudrouter_router_service::domain::{
    AiRouteModelRequirement, AiRouteStrategy, BillingMeter, RoutingCapability,
};

fn classify_openai(
    method: Method,
    path: &str,
) -> (
    sdkwork_cloudrouter_router_service::application::InvocationResource,
    InvocationBilling,
    InvocationRouting,
) {
    OpenAiResourceClassifier
        .classify(&InvocationClassificationRequest::new(method, path))
        .expect("classification")
        .into_parts()
}

#[test]
fn classifies_openai_model_calls_as_model_resources() {
    for (method, path, route_key, api_code, resource_type, capability, meter) in [
        (
            Method::POST,
            "/v1/chat/completions",
            "openai/model/chat_completions",
            "openai.chat_completions",
            ResourceType::ChatCompletion,
            RoutingCapability::Chat,
            BillingMeter::LlmInputToken,
        ),
        (
            Method::POST,
            "/v1/embeddings",
            "openai/model/embeddings",
            "openai.embeddings",
            ResourceType::Embedding,
            RoutingCapability::Embedding,
            BillingMeter::EmbeddingInputToken,
        ),
    ] {
        let (resource, billing, routing) = classify_openai(method, path);

        assert_eq!(InvocationSurface::OpenAiCompatible, resource.surface);
        assert_eq!(route_key, resource.route_key);
        assert_eq!(api_code, resource.api_code);
        assert_eq!(resource_type, resource.resource_type);
        assert_eq!(capability, resource.capability);
        assert_eq!(
            AiRouteModelRequirement::Required,
            resource.model_requirement
        );
        assert_eq!(Some(meter), billing.meter);
        assert_eq!(BillingMode::Composite, billing.mode);
        assert_eq!(AiRouteStrategy::StatelessFailover, routing.strategy);
    }

    let (resource, billing, routing) = classify_openai(Method::POST, "/v1/responses");
    assert_eq!("openai/model/responses", resource.route_key);
    assert_eq!("openai.responses", resource.api_code);
    assert_eq!(ResourceType::Response, resource.resource_type);
    assert_eq!(RoutingCapability::Chat, resource.capability);
    assert_eq!(
        AiRouteModelRequirement::Required,
        resource.model_requirement
    );
    assert_eq!(Some(BillingMeter::LlmInputToken), billing.meter);
    assert_eq!(BillingMode::Composite, billing.mode);
    assert_eq!(AiRouteStrategy::CreateThenSticky, routing.strategy);
    let sticky = routing.sticky.expect("response sticky");
    assert_eq!(StickyMode::CreateThenSticky, sticky.mode);
    assert_eq!("response", sticky.object_type);
}

#[test]
fn classifies_openai_management_api_requests_and_free_endpoints() {
    let (files, billing, routing) = classify_openai(Method::POST, "/v1/files");
    assert_eq!("openai/management/files", files.route_key);
    assert_eq!("openai.files", files.api_code);
    assert_eq!(ResourceType::File, files.resource_type);
    assert_eq!(BillingMode::ApiRequest, billing.mode);
    assert_eq!(Some(BillingMeter::ApiRequest), billing.meter);
    assert_eq!(AiRouteStrategy::CreateThenSticky, routing.strategy);
    let sticky = routing.sticky.expect("file sticky");
    assert_eq!(StickyMode::CreateThenSticky, sticky.mode);
    assert_eq!(StickyScope::Object, sticky.scope);
    assert_eq!("file", sticky.object_type);

    let (models, billing, routing) = classify_openai(Method::GET, "/v1/models");
    assert_eq!("openai/management/models", models.route_key);
    assert_eq!(ResourceType::FreeEndpoint, models.resource_type);
    assert_eq!(BillingMode::Free, billing.mode);
    assert_eq!(None, billing.meter);
    assert_eq!(AiRouteStrategy::PrimaryAccount, routing.strategy);
}

#[test]
fn classifies_deepseek_web_tools_as_request_billed_api_endpoints() {
    // DeepSeek publishes both tools as raw JSON APIs on `/v1`. They carry no
    // model, and DeepSeek bills them per successful request (5 CNY / 1,000
    // calls), never per result, so the classification must be
    // `model_requirement = Ignored` + `BillingMeter::ApiRequest` — the shape
    // `BillingPolicyInterceptor` maps onto `api_request_policy()`.
    for (path, api_code, route_key) in [
        (
            "/v1/tools/search",
            "deepseek.web_search",
            "deepseek/web/tools_search",
        ),
        (
            "/v1/tools/fetch",
            "deepseek.web_fetch",
            "deepseek/web/tools_fetch",
        ),
    ] {
        let (resource, billing, routing) = classify_openai(Method::POST, path);

        assert_eq!(route_key, resource.route_key, "{path}");
        assert_eq!(api_code, resource.api_code, "{path}");
        assert_eq!(InvocationSurface::OpenAiCompatible, resource.surface);
        assert_eq!(ResourceType::ProviderNativeApi, resource.resource_type);
        assert_eq!(RoutingCapability::Network, resource.capability);
        assert_eq!(AiRouteModelRequirement::Ignored, resource.model_requirement);
        // The route carries no client-supplied model, but the classifier binds
        // the DeepSeek tool SKU so the catalog can price the call ("web_tools"
        // on the `deepseek/web_tools` catalog key). Both `requested_model` and
        // the catalog key are therefore the tool identity, not a model name.
        assert_eq!(
            Some("web_tools"),
            resource.requested_model.as_deref(),
            "{path}"
        );
        assert_eq!(
            Some("deepseek/web_tools"),
            resource.requested_model_catalog_key.as_deref(),
            "{path}"
        );
        assert_eq!(BillingMode::ApiRequest, billing.mode, "{path}");
        assert_eq!(Some(BillingMeter::ApiRequest), billing.meter, "{path}");
        assert_eq!(AiRouteStrategy::PrimaryAccount, routing.strategy, "{path}");
        assert_eq!(None, routing.sticky, "{path}");
    }
}

#[test]
fn classifies_lookup_and_parent_sticky_resources() {
    let (file_content, _billing, routing) =
        classify_openai(Method::GET, "/v1/files/file_123/content");
    assert_eq!("openai/management/files", file_content.route_key);
    assert_eq!(ResourceType::File, file_content.resource_type);
    assert_eq!(Some("file_123"), file_content.resource_id.as_deref());
    assert_eq!(AiRouteStrategy::LookupSticky, routing.strategy);
    let sticky = routing.sticky.expect("file lookup sticky");
    assert_eq!(StickyMode::LookupSticky, sticky.mode);
    assert_eq!(Some("file_123"), sticky.object_id.as_deref());

    let (thread_run, _billing, routing) =
        classify_openai(Method::POST, "/v1/threads/thread_123/runs");
    assert_eq!("openai/management/threads", thread_run.route_key);
    assert_eq!(ResourceType::Thread, thread_run.resource_type);
    assert_eq!(Some("thread_123"), thread_run.parent_resource_id.as_deref());
    assert_eq!(AiRouteStrategy::ParentSticky, routing.strategy);
    let sticky = routing.sticky.expect("thread parent sticky");
    assert_eq!(StickyMode::ParentSticky, sticky.mode);
    assert_eq!(StickyScope::Parent, sticky.scope);
    assert_eq!(Some("thread_123"), sticky.parent_object_id.as_deref());
}

#[test]
fn classifies_openai_modal_generation_and_management_resource_families() {
    for (
        method,
        path,
        route_key,
        api_code,
        resource_type,
        capability,
        billing_mode,
        model_requirement,
        route_strategy,
    ) in [
        (
            Method::POST,
            "/v1/images/generations",
            "openai/model/images/generations",
            "openai.images.generations",
            ResourceType::Image,
            RoutingCapability::Image,
            BillingMode::Composite,
            AiRouteModelRequirement::Optional,
            AiRouteStrategy::StatelessFailover,
        ),
        (
            Method::POST,
            "/v1/audio/speech",
            "openai/model/audio",
            "openai.audio.speech",
            ResourceType::Audio,
            RoutingCapability::Audio,
            BillingMode::Composite,
            AiRouteModelRequirement::Required,
            AiRouteStrategy::StatelessFailover,
        ),
        (
            Method::GET,
            "/v1/audio/voices",
            "openai/management/audio_voices",
            "openai.audio.voices",
            ResourceType::Audio,
            RoutingCapability::Audio,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Ignored,
            AiRouteStrategy::PrimaryAccount,
        ),
        (
            Method::POST,
            "/v1/uploads",
            "openai/management/uploads",
            "openai.uploads",
            ResourceType::Upload,
            RoutingCapability::Network,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Ignored,
            AiRouteStrategy::CreateThenSticky,
        ),
        (
            Method::POST,
            "/v1/vector_stores",
            "openai/management/vector_stores",
            "openai.vector_stores",
            ResourceType::VectorStore,
            RoutingCapability::Embedding,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Ignored,
            AiRouteStrategy::CreateThenSticky,
        ),
        (
            Method::POST,
            "/v1/batches",
            "openai/management/batches",
            "openai.batches",
            ResourceType::Batch,
            RoutingCapability::Network,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Ignored,
            AiRouteStrategy::CreateThenSticky,
        ),
        (
            Method::GET,
            "/v1/conversations",
            "openai/management/conversations",
            "openai.conversations",
            ResourceType::Conversation,
            RoutingCapability::Chat,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Ignored,
            AiRouteStrategy::PrimaryAccount,
        ),
        (
            Method::GET,
            "/v1/containers/container_123/files/file_123/content",
            "openai/management/containers",
            "openai.containers",
            ResourceType::Container,
            RoutingCapability::Network,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Ignored,
            AiRouteStrategy::LookupSticky,
        ),
        (
            Method::POST,
            "/v1/realtime/calls",
            "openai/model/realtime",
            "openai.realtime",
            ResourceType::RealtimeSession,
            RoutingCapability::Chat,
            BillingMode::Composite,
            AiRouteModelRequirement::Required,
            AiRouteStrategy::CreateThenSticky,
        ),
        (
            Method::POST,
            "/v1/assistants",
            "openai/management/assistants",
            "openai.assistants",
            ResourceType::Assistant,
            RoutingCapability::Chat,
            BillingMode::ApiRequest,
            AiRouteModelRequirement::Optional,
            AiRouteStrategy::CreateThenSticky,
        ),
    ] {
        let (resource, billing, routing) = classify_openai(method, path);

        assert_eq!(route_key, resource.route_key, "{path}");
        assert_eq!(api_code, resource.api_code, "{path}");
        assert_eq!(resource_type, resource.resource_type, "{path}");
        assert_eq!(capability, resource.capability, "{path}");
        assert_eq!(billing_mode, billing.mode, "{path}");
        assert_eq!(model_requirement, resource.model_requirement, "{path}");
        assert_eq!(route_strategy, routing.strategy, "{path}");
    }
}

#[test]
fn rejects_provider_control_plane_routes() {
    for (method, path) in [
        (Method::GET, "/v1/evals"),
        (Method::POST, "/v1/evals/eval_123/runs"),
        (Method::GET, "/v1/fine_tuning/jobs/ftjob_123/events"),
        (Method::GET, "/v1/skills/skill_123/content"),
        (Method::GET, "/v1/organization/costs"),
        (Method::GET, "/v1/projects/proj_123/api_keys"),
        (Method::DELETE, "/v1/models/gpt-4o-mini"),
    ] {
        let error = OpenAiResourceClassifier
            .classify(&InvocationClassificationRequest::new(method.clone(), path))
            .expect_err("provider control-plane route must not be classified");

        assert_eq!(
            sdkwork_cloudrouter_router_service::application::InvocationErrorKind::ResourceClassification,
            error.kind
        );
    }
}

#[test]
fn classifies_extended_sticky_object_ids() {
    for (method, path, resource_type, expected_id) in [
        (
            Method::GET,
            "/v1/vector_stores/vs_123/search",
            ResourceType::VectorStore,
            "vs_123",
        ),
        (
            Method::POST,
            "/v1/batches/batch_123/cancel",
            ResourceType::Batch,
            "batch_123",
        ),
        (
            Method::POST,
            "/v1/realtime/calls/call_123/hangup",
            ResourceType::RealtimeSession,
            "call_123",
        ),
        (
            Method::GET,
            "/v1/responses/resp_123",
            ResourceType::Response,
            "resp_123",
        ),
        (
            Method::GET,
            "/v1/assistants/asst_123",
            ResourceType::Assistant,
            "asst_123",
        ),
    ] {
        let (resource, _billing, routing) = classify_openai(method, path);

        assert_eq!(resource_type, resource.resource_type, "{path}");
        assert_eq!(Some(expected_id), resource.resource_id.as_deref(), "{path}");
        assert_eq!(AiRouteStrategy::LookupSticky, routing.strategy, "{path}");
        assert_eq!(
            Some(expected_id),
            routing
                .sticky
                .as_ref()
                .and_then(|sticky| sticky.object_id.as_deref()),
            "{path}"
        );
    }
}

#[test]
fn classifies_provider_native_routes_from_provider_prefix_and_endpoint_key() {
    let request = InvocationClassificationRequest::new(Method::POST, "/kling/v1/videos/text2video")
        .with_supplier_code("kling")
        .with_provider_family("media")
        .with_endpoint_key("text_to_video")
        .with_capability(RoutingCapability::Video);

    let classification = ProviderNativeResourceClassifier
        .classify(&request)
        .expect("provider native classification");
    let (resource, billing, routing) = classification.into_parts();

    assert_eq!(InvocationSurface::ProviderNative, resource.surface);
    assert_eq!(Some("kling"), resource.supplier_code.as_deref());
    assert_eq!(Some("media"), resource.provider_family.as_deref());
    assert_eq!("kling.text_to_video", resource.route_key);
    assert_eq!("kling.text_to_video", resource.api_code);
    assert_eq!(Some("text_to_video"), resource.endpoint_key.as_deref());
    assert_eq!(ResourceType::ProviderNativeApi, resource.resource_type);
    assert_eq!(RoutingCapability::Video, resource.capability);
    assert_eq!(BillingMode::ExternalUsageLine, billing.mode);
    assert_eq!(AiRouteStrategy::CreateThenSticky, routing.strategy);
    let sticky = routing.sticky.expect("provider-native media sticky");
    assert_eq!(StickyMode::CreateThenSticky, sticky.mode);
    assert_eq!(StickyScope::Object, sticky.scope);
    assert_eq!("video_task", sticky.object_type);
}

#[test]
fn classifies_provider_native_standard_paths_to_seeded_route_keys() {
    for (provider, path, route_key, capability, model_requirement, route_strategy, sticky_type) in [
        (
            "kling",
            "/v1/videos/text2video",
            "kling.text_to_video",
            RoutingCapability::Video,
            AiRouteModelRequirement::Optional,
            AiRouteStrategy::CreateThenSticky,
            Some("video_task"),
        ),
        (
            "google",
            "/v1beta/models/gemini-2.5-flash:generateContent",
            "gemini.generate_content",
            RoutingCapability::Chat,
            AiRouteModelRequirement::Required,
            AiRouteStrategy::StatelessFailover,
            None,
        ),
        (
            "tencent-cloud",
            "/vidu/ent/v2/start-end2video",
            "vidu.start_end_to_video",
            RoutingCapability::Video,
            AiRouteModelRequirement::Optional,
            AiRouteStrategy::CreateThenSticky,
            Some("video_task"),
        ),
    ] {
        let request = InvocationClassificationRequest::new(Method::POST, path)
            .with_supplier_code(provider)
            .with_provider_family("media");

        let classification = ProviderNativeResourceClassifier
            .classify(&request)
            .expect("provider native classification");
        let (resource, billing, routing) = classification.into_parts();

        assert_eq!(
            InvocationSurface::ProviderNative,
            resource.surface,
            "{path}"
        );
        assert_eq!(route_key, resource.route_key, "{path}");
        assert_eq!(route_key, resource.api_code, "{path}");
        assert_eq!(Some(route_key), resource.endpoint_key.as_deref(), "{path}");
        assert_eq!(capability, resource.capability, "{path}");
        assert_eq!(model_requirement, resource.model_requirement, "{path}");
        assert_eq!(BillingMode::ExternalUsageLine, billing.mode, "{path}");
        assert_eq!(route_strategy, routing.strategy, "{path}");
        assert_eq!(
            sticky_type,
            routing
                .sticky
                .as_ref()
                .map(|sticky| sticky.object_type.as_str()),
            "{path}"
        );
    }
}

#[test]
fn classifies_provider_native_unknown_paths_with_normalized_fallback_route_key() {
    let request = InvocationClassificationRequest::new(Method::POST, "/v2/custom/jobs")
        .with_supplier_code("Custom-Provider")
        .with_capability(RoutingCapability::Network);

    let classification = ProviderNativeResourceClassifier
        .classify(&request)
        .expect("provider native classification");
    let (resource, _billing, routing) = classification.into_parts();

    assert_eq!(Some("custom-provider"), resource.supplier_code.as_deref());
    assert_eq!("custom-provider.jobs", resource.route_key);
    assert_eq!("custom-provider.jobs", resource.api_code);
    assert_eq!(Some("jobs"), resource.endpoint_key.as_deref());
    assert_eq!(RoutingCapability::Network, resource.capability);
    assert_eq!(
        AiRouteModelRequirement::Optional,
        resource.model_requirement
    );
    assert_eq!(AiRouteStrategy::StatelessFailClosed, routing.strategy);
    assert!(routing.sticky.is_none());
}

/// Every OpenAI video create is async: the video object lives on the account
/// that created it, and the read/query/content/delete arms must find it on
/// that same account. A poll routed to the primary account asks a different
/// account for the video and reports "not found" while the render is running.
#[test]
fn openai_video_creates_pin_the_video_and_lookups_follow_the_same_account() {
    for (method, path) in [
        (Method::POST, "/v1/videos"),
        (Method::POST, "/v1/videos/edits"),
        (Method::POST, "/v1/videos/extensions"),
        (Method::POST, "/v1/videos/video_123/remix"),
    ] {
        let (_resource, _billing, routing) = classify_openai(method, path);
        assert_eq!(
            AiRouteStrategy::CreateThenSticky,
            routing.strategy,
            "{path} creates a video and must pin the video object"
        );
        let sticky = routing.sticky.expect("video create sticky");
        assert_eq!(StickyMode::CreateThenSticky, sticky.mode, "{path}");
        assert_eq!(StickyScope::Object, sticky.scope, "{path}");
        assert_eq!("video", sticky.object_type, "{path}");
    }

    for path in ["/v1/videos/video_123", "/v1/videos/video_123/content"] {
        let (resource, _billing, routing) = classify_openai(Method::GET, path);
        assert_eq!("openai.video", resource.api_code, "{path}");
        assert_eq!(ResourceType::Video, resource.resource_type, "{path}");
        assert_eq!(
            AiRouteStrategy::LookupSticky,
            routing.strategy,
            "{path} must look the video up on the account that created it"
        );
        let sticky = routing.sticky.expect("video lookup sticky");
        assert_eq!(StickyMode::LookupSticky, sticky.mode, "{path}");
        assert_eq!("video", sticky.object_type, "{path}");
        assert_eq!(Some("video_123"), sticky.object_id.as_deref(), "{path}");
    }

    // A Sora character is a reusable asset, not a rendered video; it must not
    // inherit the video object's stickiness.
    let (_resource, _billing, routing) =
        classify_openai(Method::GET, "/v1/videos/characters/char_123");
    assert_eq!(AiRouteStrategy::PrimaryAccount, routing.strategy);
    assert!(routing.sticky.is_none());
}

/// The OpenAI-compatible video-generation face also answers a video object
/// that is read back through `GET /v1/videos/{id}`; it must record the same
/// `video` binding as `POST /v1/videos` or the follow-up read could land on a
/// different pooled account (串号).
#[test]
fn openai_compatible_video_generations_pins_the_created_video() {
    let (resource, billing, routing) = classify_openai(Method::POST, "/v1/videos/generations");
    assert_eq!("openai.videos.generations", resource.api_code);
    assert_eq!(ResourceType::Video, resource.resource_type);
    assert_eq!(Some(BillingMeter::VideoResult), billing.meter);
    assert_eq!(AiRouteStrategy::CreateThenSticky, routing.strategy);
    let sticky = routing.sticky.expect("compatible video create sticky");
    assert_eq!(StickyMode::CreateThenSticky, sticky.mode);
    assert_eq!(StickyScope::Object, sticky.scope);
    assert_eq!("video", sticky.object_type);

    let (_resource, _billing, routing) = classify_openai(Method::GET, "/v1/videos/video_123");
    assert_eq!(AiRouteStrategy::LookupSticky, routing.strategy);
    let sticky = routing.sticky.expect("video lookup sticky");
    assert_eq!("video", sticky.object_type);
    assert_eq!(Some("video_123"), sticky.object_id.as_deref());
}
