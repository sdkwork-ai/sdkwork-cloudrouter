use std::sync::Arc;

use serde_json::Value;

use super::routing::STICKY_SCOPE_SESSION;
use super::{
    adapter_response_status_code, DispatchMode, Invocation, InvocationDispatchResponse,
    InvocationError, InvocationErrorKind, InvocationFuture, InvocationInterceptor,
    InvocationSurface, StickyMode, StickyRouteConstraint,
};
use crate::domain::AiRouteModelRequirement;
use crate::ports::{
    StickyObjectRouteBinding, StickyObjectRouteLookup, StickyObjectRouteUpsert, StickyRouteStore,
};

/// Shared sticky object type for async media tasks: a typed create binding
/// (`video_task`, `image_task`, `audio_task`, `music_task`) is also stored
/// under this alias so a poll can find the task without knowing its asset type.
pub(crate) const STICKY_TASK_ALIAS_TYPE: &str = "task";
/// A vendor-managed voice created on one account (ElevenLabs instant voice
/// cloning) and referenced later by `voice_id` in text-to-speech.
pub(crate) const STICKY_VOICE_OBJECT_TYPE: &str = "voice";

#[derive(Clone)]
pub struct StickyResolutionInterceptor {
    store: Arc<dyn StickyRouteStore>,
}

impl StickyResolutionInterceptor {
    pub fn new(store: Arc<dyn StickyRouteStore>) -> Self {
        Self { store }
    }
}

impl InvocationInterceptor for StickyResolutionInterceptor {
    fn name(&self) -> &str {
        "sticky_resolution"
    }

    fn before<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            let Some(sticky) = invocation.routing.sticky.clone() else {
                return Ok(());
            };

            let (object_type, object_id) = match sticky.mode {
                StickyMode::CreateThenSticky | StickyMode::None => return Ok(()),
                StickyMode::LookupSticky => {
                    let object_id = sticky
                        .object_id
                        .clone()
                        .or_else(|| invocation.resource.resource_id.clone())
                        .ok_or_else(|| sticky_error("sticky lookup requires object id"))?;
                    (sticky.object_type.clone(), object_id)
                }
                StickyMode::ParentSticky => {
                    let object_id = sticky
                        .parent_object_id
                        .clone()
                        .or_else(|| invocation.resource.parent_resource_id.clone())
                        .ok_or_else(|| {
                            sticky_error("parent sticky lookup requires parent object id")
                        })?;
                    let object_type = sticky
                        .parent_object_type
                        .clone()
                        .unwrap_or_else(|| sticky.object_type.clone());
                    (object_type, object_id)
                }
                StickyMode::SessionSticky => {
                    // 会话 sticky 缺少会话 id 时按无 sticky 处理，走常规路由。
                    let Some(object_id) = sticky
                        .object_id
                        .clone()
                        .map(|id| id.trim().to_owned())
                        .filter(|id| !id.is_empty())
                    else {
                        invocation.routing.sticky = None;
                        return Ok(());
                    };
                    (sticky.object_type.clone(), object_id)
                }
            };

            let query = StickyObjectRouteLookup {
                tenant_id: invocation.subject.tenant_id,
                organization_id: invocation.subject.organization_id,
                object_type: object_type.clone(),
                object_id: object_id.clone(),
            };
            let binding = match self.store.find_binding(query.clone()).await {
                Ok(binding) => binding,
                Err(error) => {
                    // 会话 sticky 是 cache 亲和提示而非正确性约束：存储故障
                    // 降级为常规路由，不让亲和查找拖垮请求。
                    if sticky.mode == StickyMode::SessionSticky {
                        tracing::warn!(
                            tenant_id = invocation.subject.tenant_id,
                            organization_id = invocation.subject.organization_id,
                            object_type = %query.object_type,
                            object_id = %query.object_id,
                            error = %error,
                            "session sticky lookup failed; falling back to regular routing"
                        );
                        invocation.routing.sticky = None;
                        return Ok(());
                    }
                    return Err(sticky_error(format!(
                        "failed to resolve sticky route binding for {} {}: {error}",
                        query.object_type, query.object_id
                    )));
                }
            };

            match binding {
                Some(binding) => {
                    apply_sticky_binding(invocation, binding);
                    Ok(())
                }
                // 会话 sticky 是 cache 亲和提示而非资源依赖：未命中时回退
                // 常规路由，成功后由 sticky_commit 首次写入会话绑定。
                None if matches!(
                    sticky.mode,
                    StickyMode::ParentSticky | StickyMode::SessionSticky
                ) =>
                {
                    invocation.routing.sticky = None;
                    Ok(())
                }
                // Provider-native task polls look a task up through the shared
                // `task` alias binding. A task created before bindings were
                // recorded (or through a surface that does not pin) has no
                // binding yet; fall back to regular account routing instead of
                // failing the poll, which is exactly the pre-binding behaviour.
                None if sticky.mode == StickyMode::LookupSticky
                    && matches!(
                        sticky.object_type.as_str(),
                        STICKY_TASK_ALIAS_TYPE | STICKY_VOICE_OBJECT_TYPE
                    ) =>
                {
                    invocation.routing.sticky = None;
                    Ok(())
                }
                None => Err(sticky_error(format!(
                    "sticky route binding not found for {object_type} {object_id}"
                ))),
            }
        })
    }
}

#[derive(Clone)]
pub struct StickyCommitInterceptor {
    store: Arc<dyn StickyRouteStore>,
}

impl StickyCommitInterceptor {
    pub fn new(store: Arc<dyn StickyRouteStore>) -> Self {
        Self { store }
    }
}

impl InvocationInterceptor for StickyCommitInterceptor {
    fn name(&self) -> &str {
        "sticky_commit"
    }

    fn after<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            let Some(sticky) = invocation.routing.sticky.as_ref() else {
                return Ok(());
            };
            // MiniMax video is a two-step result read: the task poll answers a
            // `file_id`, and the next request (`/v1/files/retrieve?file_id=`)
            // must reach the same account that produced it. Record a `task`
            // alias for the file id from a successful task-query response so
            // the file retrieve resolves the creating account too.
            let records_task_file_alias = sticky.mode == StickyMode::LookupSticky
                && sticky.object_type == STICKY_TASK_ALIAS_TYPE
                && invocation.resource.api_code == "minimax.video_generation_task_query";
            if !matches!(
                sticky.mode,
                StickyMode::CreateThenSticky | StickyMode::ParentSticky | StickyMode::SessionSticky
            ) && !records_task_file_alias
            {
                return Ok(());
            }

            let Some(response) = invocation.dispatch.response.as_ref() else {
                return Ok(());
            };
            if !effective_response_is_success(invocation, response) {
                return Ok(());
            }
            // 会话 sticky 以请求中的会话 id 作为绑定键（会话 id 会透传给
            // 上游账号），因此不依赖响应体——流式（SSE）响应没有 JSON body
            // 也必须能提交绑定；其余模式仍从成功响应中提取对象 id。
            // An interrupted stream (client cancel, deadline, upstream failure)
            // keeps its 200 transport status, but committing its binding would
            // pin every later request in this session to the account that just
            // failed mid-answer.
            if invocation.telemetry.stream_interrupted {
                return Ok(());
            }
            let object_id = match sticky.mode {
                StickyMode::SessionSticky => sticky
                    .object_id
                    .clone()
                    .map(|id| id.trim().to_owned())
                    .filter(|id| !id.is_empty()),
                StickyMode::LookupSticky if records_task_file_alias => {
                    let Some(response_body) = effective_response_body(invocation, response) else {
                        return Ok(());
                    };
                    task_derived_sticky_object_id(&response_body)
                }
                _ => {
                    let Some(response_body) = effective_response_body(invocation, response) else {
                        return Ok(());
                    };
                    sticky_response_object_id(&sticky.object_type, &response_body)
                }
            };
            let Some(object_id) = object_id else {
                return Ok(());
            };

            let account = invocation.account.as_ref().ok_or_else(|| {
                sticky_error("sticky commit requires resolved invocation account")
            })?;
            let sticky_scope = sticky_scope_code(sticky.mode.clone());
            let command = StickyObjectRouteUpsert {
                request_id: invocation.request.request_id.clone(),
                trace_id: invocation.telemetry.trace_id.clone(),
                tenant_id: invocation.subject.tenant_id,
                organization_id: invocation.subject.organization_id,
                api_key_id: invocation.subject.api_key_id,
                account_group_id: account
                    .account_group_id
                    .or(invocation.subject.account_group_id),
                object_type: sticky.object_type.clone(),
                object_id,
                parent_object_type: sticky.parent_object_type.clone(),
                parent_object_id: sticky.parent_object_id.clone(),
                supplier_code: account.supplier_code.clone(),
                account_id: account.account_id,
                vendor_code: Some(account.supplier_code.clone()),
                api_code: invocation.resource.api_code.clone(),
                catalog_key: invocation
                    .resource
                    .requested_model_catalog_key
                    .clone()
                    .or_else(|| Some(invocation.resource.route_key.clone())),
                provider_model: account
                    .provider_model
                    .clone()
                    .or_else(|| sticky_provider_model_fallback(invocation)),
                region_code: Some(account.region_code.clone()),
                sticky_scope,
                meter_code: invocation
                    .billing
                    .meter
                    .as_ref()
                    .map(|meter| meter.code().to_owned()),
            };

            // A media task create is typed (`video_task`, `image_task`,
            // `audio_task`, `music_task`) but the vendor's poll endpoint is
            // shared across those types (`kling.task_query` serves image and
            // video, `vidu.video_task_query` serves every Vidu asset). Store a
            // second binding under the shared `task` alias so a poll can look
            // the task up without knowing which asset type produced it.
            let task_alias =
                sticky
                    .object_type
                    .ends_with("_task")
                    .then(|| StickyObjectRouteUpsert {
                        object_type: STICKY_TASK_ALIAS_TYPE.to_string(),
                        ..command.clone()
                    });
            self.store.upsert_binding(command).await.map_err(|error| {
                sticky_error(format!("failed to commit sticky route binding: {error}"))
            })?;
            if let Some(task_alias) = task_alias {
                self.store
                    .upsert_binding(task_alias)
                    .await
                    .map_err(|error| {
                        sticky_error(format!(
                            "failed to commit task sticky route binding: {error}"
                        ))
                    })?;
            }
            Ok(())
        })
    }
}

fn sticky_provider_model_fallback(invocation: &Invocation) -> Option<String> {
    if invocation.resource.surface == InvocationSurface::OpenAiCompatible
        && invocation.resource.model_requirement == AiRouteModelRequirement::Ignored
    {
        return invocation
            .resource
            .requested_model_catalog_key
            .clone()
            .or_else(|| Some(invocation.resource.route_key.clone()));
    }
    invocation
        .resource
        .provider_native_model
        .clone()
        .or_else(|| invocation.resource.requested_model.clone())
}

fn apply_sticky_binding(invocation: &mut Invocation, binding: StickyObjectRouteBinding) {
    if let Some(catalog_key) = binding.catalog_key.as_ref() {
        invocation.resource.requested_model_catalog_key = Some(catalog_key.clone());
    }
    if let Some(provider_model) = binding.provider_model.as_ref() {
        invocation.resource.provider_native_model = Some(provider_model.clone());
    }
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: binding.supplier_code,
        account_id: binding.account_id,
        account_group_id: binding.account_group_id,
        vendor_code: binding.vendor_code,
        api_code: binding.api_code,
        catalog_key: binding.catalog_key,
        provider_model: binding.provider_model,
        region_code: binding.region_code,
        sticky_scope: binding.sticky_scope,
    });
}

fn effective_response_is_success(
    invocation: &Invocation,
    response: &InvocationDispatchResponse,
) -> bool {
    if invocation.dispatch.mode != DispatchMode::InternalProviderAdapter {
        return response.is_success();
    }
    response
        .body
        .as_ref()
        .and_then(adapter_response_status_code)
        .map(|status_code| (200..300).contains(&status_code))
        .unwrap_or_else(|| response.is_success())
}

fn effective_response_body(
    invocation: &Invocation,
    response: &InvocationDispatchResponse,
) -> Option<Value> {
    if let Some(body) = response.body.as_ref() {
        if invocation.dispatch.mode == DispatchMode::InternalProviderAdapter {
            return body.get("body").cloned().or_else(|| Some(body.clone()));
        }
        return Some(body.clone());
    }
    response
        .body_bytes
        .as_ref()
        .and_then(|bytes| serde_json::from_slice(bytes).ok())
}

fn sticky_response_object_id(object_type: &str, response_body: &Value) -> Option<String> {
    // OpenAI objects identify themselves as `id`; provider-native media tasks
    // answer `task_id` at the top level (Vidu, Suno, Mureka, flat Kling tasks),
    // a wrapped envelope `{ data: { task_id } }` (Kling image/audio),
    // `{ output: { task_id } }` (Alibaba), `{ request_id }` (xAI video),
    // `{ resp: { video_id } }` (PixVerse, numeric), or a long-running
    // operation `name` (Veo: `models/{model}/operations/{id}`). The generated
    // media task id is the object every later poll addresses, so all of these
    // shapes must be recognised or the binding is never recorded.
    let read = |value: Option<&Value>| value.and_then(sticky_id_value);
    let nested = |container: Option<&Value>, key: &str| {
        container
            .and_then(|value| value.get(key))
            .and_then(sticky_id_value)
    };
    // Priority: an explicit task id first (top-level, then provider envelopes
    // such as Kling's `{ data: { task_id }, request_id }` and Alibaba's
    // `{ output: { task_id } }`), then generic object ids, then the voice id,
    // then video ids, and only last the request id (xAI answers a bare
    // `{ request_id }`). Kling's image/audio envelopes carry BOTH a top-level
    // `request_id` (a request trace id) and `data.task_id`; reading
    // `request_id` earlier bound the wrong upstream id, so the poll looked up
    // a task that never existed and fell back to regular account routing.
    let id = read(response_body.get("task_id"))
        .or_else(|| nested(response_body.get("data"), "task_id"))
        .or_else(|| nested(response_body.get("output"), "task_id"))
        .or_else(|| read(response_body.get("id")))
        .or_else(|| nested(response_body.get("data"), "id"))
        .or_else(|| nested(response_body.get("output"), "id"))
        .or_else(|| read(response_body.get("voice_id")))
        .or_else(|| nested(response_body.get("data"), "voice_id"))
        .or_else(|| nested(response_body.get("output"), "voice_id"))
        .or_else(|| read(response_body.get("video_id")))
        .or_else(|| nested(response_body.get("resp"), "video_id"))
        .or_else(|| read(response_body.get("request_id")))
        .or_else(|| {
            object_type
                .ends_with("_task")
                .then(|| read(response_body.get("name")))
                .flatten()
        })?;
    // When the response includes an "object" field, verify it matches the
    // expected object type. If it doesn't match, skip binding to prevent
    // associating an unrelated resource with the sticky route.
    if let Some(actual_object) = response_body
        .get("object")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        if !sticky_response_object_matches(object_type, actual_object) {
            return None;
        }
    }
    Some(id)
}

/// Reads the follow-up object id a successful task poll derives (MiniMax's
/// `file_id`), which becomes a `task` alias binding for the next read.
fn task_derived_sticky_object_id(response_body: &Value) -> Option<String> {
    let read = |value: Option<&Value>| value.and_then(sticky_id_value);
    read(response_body.get("file_id"))
        .or_else(|| {
            response_body
                .get("data")
                .and_then(|data| read(data.get("file_id")))
        })
        .or_else(|| {
            response_body
                .get("output")
                .and_then(|output| read(output.get("file_id")))
        })
}

/// A sticky object id may arrive as a string or a JSON integer (PixVerse
/// numbers its video tasks).
fn sticky_id_value(value: &Value) -> Option<String> {
    match value {
        Value::String(value) => {
            let value = value.trim();
            (!value.is_empty()).then(|| value.to_owned())
        }
        Value::Number(value) => Some(value.to_string()),
        _ => None,
    }
}

fn sticky_response_object_matches(expected_object_type: &str, actual_object: &str) -> bool {
    let actual = actual_object.trim();
    actual == expected_object_type
        || actual.strip_prefix("provider-") == Some(expected_object_type)
        || actual.strip_suffix(".created") == Some(expected_object_type)
}

fn sticky_scope_code(mode: StickyMode) -> String {
    match mode {
        StickyMode::ParentSticky => "parent",
        StickyMode::SessionSticky => STICKY_SCOPE_SESSION,
        StickyMode::CreateThenSticky | StickyMode::LookupSticky | StickyMode::None => "object",
    }
    .to_owned()
}

fn sticky_error(message: impl Into<String>) -> InvocationError {
    InvocationError::new(InvocationErrorKind::Routing, message)
}
