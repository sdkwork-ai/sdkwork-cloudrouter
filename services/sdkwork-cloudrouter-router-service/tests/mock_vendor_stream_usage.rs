//! Streaming-billing contract for the mock vendor.
//!
//! The dispatcher hands the mock's SSE text straight to the gateway's stream
//! transport, whose usage accumulator is the only thing that decides how much a
//! streamed call costs. A mock stream without a terminal usage frame therefore
//! settles nothing; these tests feed the mock's frames through the real
//! accumulator.

use serde_json::json;

use sdkwork_cloudrouter_mock_vendor::{MockRequest, MockVendorEngine};
use sdkwork_cloudrouter_router_service::application::{
    StreamingUsageAccumulator, StreamingUsageFormat,
};

fn stream_text(path: &str, supplier: &str, body: &serde_json::Value) -> String {
    let engine = MockVendorEngine::from_embedded().expect("embedded mock catalog");
    let response = engine.respond(
        &MockRequest::new("POST", path)
            .with_body(body)
            .with_account(supplier, 1)
            .with_stream(true),
    );
    response
        .stream
        .expect("streaming operation must render frames")
        .text()
        .to_owned()
}

#[test]
fn openai_chat_stream_settles_usage_from_its_terminal_frame() {
    let text = stream_text(
        "/v1/chat/completions",
        "openai",
        &json!({"model": "gpt-4o-mini", "stream": true, "messages": []}),
    );
    let mut accumulator = StreamingUsageAccumulator::new(StreamingUsageFormat::ServerSentEvents);
    accumulator
        .observe(text.as_bytes())
        .expect("observe mock SSE");
    let usage = accumulator
        .finish()
        .expect("finish mock SSE")
        .expect("the stream must carry a terminal usage frame");
    assert_eq!(
        Some(48),
        usage
            .pointer("/usage/total_tokens")
            .and_then(serde_json::Value::as_i64)
    );
    assert_eq!(
        Some(16),
        usage
            .pointer("/usage/completion_tokens")
            .and_then(serde_json::Value::as_i64)
    );
}

#[test]
fn anthropic_message_stream_settles_output_tokens() {
    let text = stream_text(
        "/v1/messages",
        "anthropic",
        &json!({"model": "claude-3-5-sonnet-latest", "max_tokens": 16, "stream": true, "messages": []}),
    );
    assert!(text.contains("event: message_delta"));
    let mut accumulator = StreamingUsageAccumulator::new(StreamingUsageFormat::ServerSentEvents);
    accumulator
        .observe(text.as_bytes())
        .expect("observe mock SSE");
    let usage = accumulator
        .finish()
        .expect("finish mock SSE")
        .expect("the stream must carry a terminal usage frame");
    assert_eq!(
        Some(16),
        usage
            .pointer("/usage/output_tokens")
            .and_then(serde_json::Value::as_i64)
    );
}

#[test]
fn gemini_stream_generate_content_settles_usage_from_the_json_array() {
    let engine = MockVendorEngine::from_embedded().expect("embedded mock catalog");
    let response = engine.respond(
        &MockRequest::new(
            "POST",
            "/google/v1beta/models/gemini-2.0-flash:streamGenerateContent",
        )
        .with_body(&json!({"contents": [{"parts": [{"text": "hi"}]}]}))
        .with_account("google", 1)
        .with_stream(true),
    );
    let text = response
        .stream
        .expect("Gemini streaming answers a chunked JSON array")
        .text()
        .to_owned();
    let mut accumulator = StreamingUsageAccumulator::new(StreamingUsageFormat::JsonArray);
    accumulator
        .observe(text.as_bytes())
        .expect("observe mock JSON array");
    let usage = accumulator
        .finish()
        .expect("finish mock JSON array")
        .expect("the array must carry usageMetadata");
    assert_eq!(
        Some(48),
        usage
            .pointer("/usageMetadata/totalTokenCount")
            .and_then(serde_json::Value::as_i64)
            .or_else(|| usage
                .get("totalTokenCount")
                .and_then(serde_json::Value::as_i64))
    );
}
