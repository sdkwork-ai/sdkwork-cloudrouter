use serde_json::{json, Value};

use crate::catalog::MockOperation;
use crate::engine::MaterializeContext;
use crate::response::MockStreamBody;

/// Text every streamed delta carries; long enough to exercise token accounting.
const DELTA_TEXT: &str = "SDKWork mock vendor streaming response.";

/// Renders the streaming frames for an operation.
///
/// Returns `None` when the operation does not declare a streaming shape, so a
/// client that sends `stream: true` to a non-streaming endpoint still receives
/// the contract's JSON response instead of malformed frames.
pub(crate) fn render(
    operation: &MockOperation,
    body: Option<&Value>,
    context: &MaterializeContext<'_>,
) -> Option<MockStreamBody> {
    let path = operation.path.as_str();
    if path.contains(":streamGenerateContent") {
        return Some(MockStreamBody::JsonArray(render_json_array(body, context)));
    }
    let generic_stream = operation.streaming
        || (path.ends_with("/messages") && operation.vendor.eq_ignore_ascii_case("anthropic"));
    if !generic_stream {
        return None;
    }
    if path.ends_with("/chat/completions") {
        return Some(MockStreamBody::Sse(render_chat_chunks(context)));
    }
    if path.ends_with("/completions") {
        return Some(MockStreamBody::Sse(render_completion_chunks(context)));
    }
    if path.ends_with("/responses") {
        return Some(MockStreamBody::Sse(render_response_events(body, context)));
    }
    if path.ends_with("/messages") && operation.vendor.eq_ignore_ascii_case("anthropic") {
        return Some(MockStreamBody::Sse(render_anthropic_events(body, context)));
    }
    Some(MockStreamBody::Sse(render_generic_events(body)))
}

fn model_of(body: Option<&Value>, context: &MaterializeContext<'_>) -> String {
    context
        .echo("model")
        .and_then(|value| value.as_str().map(str::to_owned))
        .or_else(|| {
            body.and_then(|body| body.get("model"))
                .and_then(Value::as_str)
                .map(str::to_owned)
        })
        .unwrap_or_else(|| "mock-model".to_owned())
}

fn sse_frame(event: Option<&str>, data: &Value) -> String {
    let payload = serde_json::to_string(data).unwrap_or_else(|_| "{}".to_owned());
    match event {
        Some(event) => format!("event: {event}\ndata: {payload}\n\n"),
        None => format!("data: {payload}\n\n"),
    }
}

fn render_chat_chunks(context: &MaterializeContext<'_>) -> String {
    let id = context.id_for("chat_completion");
    let created = context.timestamp();
    let model = model_of(None, context);
    let mut frames = String::new();
    frames.push_str(&sse_frame(
        None,
        &json!({
            "id": id,
            "object": "chat.completion.chunk",
            "created": created,
            "model": model,
            "choices": [{
                "index": 0,
                "delta": {"role": "assistant", "content": DELTA_TEXT},
                "finish_reason": null
            }]
        }),
    ));
    frames.push_str(&sse_frame(
        None,
        &json!({
            "id": id,
            "object": "chat.completion.chunk",
            "created": created,
            "model": model,
            "choices": [{
                "index": 0,
                "delta": {},
                "finish_reason": "stop"
            }],
            "usage": {
                "prompt_tokens": 32,
                "completion_tokens": 16,
                "total_tokens": 48
            }
        }),
    ));
    frames.push_str("data: [DONE]\n\n");
    frames
}

fn render_completion_chunks(context: &MaterializeContext<'_>) -> String {
    let id = context.id_for("completion");
    let created = context.timestamp();
    let model = model_of(None, context);
    let mut frames = String::new();
    frames.push_str(&sse_frame(
        None,
        &json!({
            "id": id,
            "object": "text_completion",
            "created": created,
            "model": model,
            "choices": [{"index": 0, "text": DELTA_TEXT, "finish_reason": null, "logprobs": null}]
        }),
    ));
    frames.push_str(&sse_frame(
        None,
        &json!({
            "id": id,
            "object": "text_completion",
            "created": created,
            "model": model,
            "choices": [{"index": 0, "text": "", "finish_reason": "stop", "logprobs": null}],
            "usage": {
                "prompt_tokens": 32,
                "completion_tokens": 16,
                "total_tokens": 48
            }
        }),
    ));
    frames.push_str("data: [DONE]\n\n");
    frames
}

fn render_response_events(body: Option<&Value>, context: &MaterializeContext<'_>) -> String {
    let id = context.id_for("response");
    let mut created = body.cloned().unwrap_or_else(|| json!({}));
    if let Value::Object(map) = &mut created {
        map.insert("id".to_owned(), Value::String(id.clone()));
        map.insert("object".to_owned(), Value::String("response".to_owned()));
        map.insert("status".to_owned(), Value::String("in_progress".to_owned()));
    }
    let mut completed = body.cloned().unwrap_or_else(|| json!({}));
    if let Value::Object(map) = &mut completed {
        map.insert("id".to_owned(), Value::String(id.clone()));
        map.insert("object".to_owned(), Value::String("response".to_owned()));
        map.insert("status".to_owned(), Value::String("completed".to_owned()));
        map.insert(
            "output_text".to_owned(),
            Value::String(DELTA_TEXT.to_owned()),
        );
        map.insert(
            "usage".to_owned(),
            json!({"input_tokens": 32, "output_tokens": 16, "total_tokens": 48}),
        );
    }
    let mut frames = String::new();
    frames.push_str(&sse_frame(
        Some("response.created"),
        &json!({"type": "response.created", "response": created}),
    ));
    frames.push_str(&sse_frame(
        Some("response.output_text.delta"),
        &json!({
            "type": "response.output_text.delta",
            "item_id": id,
            "output_index": 0,
            "content_index": 0,
            "delta": DELTA_TEXT
        }),
    ));
    frames.push_str(&sse_frame(
        Some("response.completed"),
        &json!({"type": "response.completed", "response": completed}),
    ));
    frames
}

fn render_anthropic_events(body: Option<&Value>, context: &MaterializeContext<'_>) -> String {
    let id = context.id_for("message");
    let mut message = body.cloned().unwrap_or_else(|| json!({}));
    if let Value::Object(map) = &mut message {
        map.insert("id".to_owned(), Value::String(id.clone()));
        map.insert("type".to_owned(), Value::String("message".to_owned()));
        map.insert("role".to_owned(), Value::String("assistant".to_owned()));
        map.insert(
            "content".to_owned(),
            json!([{"type": "text", "text": DELTA_TEXT}]),
        );
        map.insert(
            "usage".to_owned(),
            json!({"input_tokens": 32, "output_tokens": 16}),
        );
    }
    let mut frames = String::new();
    frames.push_str(&sse_frame(
        Some("message_start"),
        &json!({"type": "message_start", "message": message}),
    ));
    frames.push_str(&sse_frame(
        Some("content_block_start"),
        &json!({
            "type": "content_block_start",
            "index": 0,
            "content_block": {"type": "text", "text": ""}
        }),
    ));
    frames.push_str(&sse_frame(
        Some("content_block_delta"),
        &json!({
            "type": "content_block_delta",
            "index": 0,
            "delta": {"type": "text_delta", "text": DELTA_TEXT}
        }),
    ));
    frames.push_str(&sse_frame(
        Some("content_block_stop"),
        &json!({"type": "content_block_stop", "index": 0}),
    ));
    frames.push_str(&sse_frame(
        Some("message_delta"),
        &json!({
            "type": "message_delta",
            "delta": {"stop_reason": "end_turn"},
            "usage": {"output_tokens": 16}
        }),
    ));
    frames.push_str(&sse_frame(
        Some("message_stop"),
        &json!({"type": "message_stop"}),
    ));
    frames
}

fn render_json_array(body: Option<&Value>, context: &MaterializeContext<'_>) -> String {
    let mut first = body.cloned().unwrap_or_else(|| json!({}));
    let mut second = body.cloned().unwrap_or_else(|| json!({}));
    if let Value::Object(map) = &mut second {
        if let Some(Value::Array(candidates)) = map.get_mut("candidates") {
            for candidate in candidates.iter_mut() {
                if let Value::Object(candidate) = candidate {
                    candidate.insert("finishReason".to_owned(), Value::String("STOP".to_owned()));
                }
            }
        }
        map.insert(
            "usageMetadata".to_owned(),
            json!({
                "promptTokenCount": 32,
                "candidatesTokenCount": 16,
                "totalTokenCount": 48
            }),
        );
    }
    if let Value::Object(map) = &mut first {
        map.insert(
            "modelVersion".to_owned(),
            Value::String(model_of(None, context)),
        );
    }
    serde_json::to_string(&Value::Array(vec![first, second])).unwrap_or_else(|_| "[]".to_owned())
}

fn render_generic_events(body: Option<&Value>) -> String {
    let payload = body.cloned().unwrap_or_else(|| json!({}));
    let mut frames = sse_frame(None, &payload);
    frames.push_str("data: [DONE]\n\n");
    frames
}
