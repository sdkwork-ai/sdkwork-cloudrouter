//! Contract-coverage guard for the vendor mock catalog.
//!
//! Every operation the authored open-api contract publishes must be mockable.
//! This test reads the authored contract (not a copy) and fails when the
//! generated catalog drifts, when a sample body still carries an
//! un-substituted marker, or when an operation answers the wrong shape.

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

use serde_json::{json, Value};

use sdkwork_cloudrouter_mock_vendor::{MockRequest, MockVendorEngine};

const HTTP_METHODS: &[&str] = &["get", "post", "put", "patch", "delete", "head", "options"];

fn contract_path() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .join("apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json")
}

fn load_contract() -> Value {
    let source = std::fs::read_to_string(contract_path()).unwrap_or_else(|error| {
        panic!(
            "read the open-api contract {} failed: {error}",
            contract_path().display()
        )
    });
    serde_json::from_str(&source).expect("the open-api contract must be valid JSON")
}

/// Published operations as `"METHOD /path"`.
fn published_operations(contract: &Value) -> BTreeSet<String> {
    let mut operations = BTreeSet::new();
    let paths = contract
        .get("paths")
        .and_then(Value::as_object)
        .expect("the open-api contract must declare paths");
    for (path, item) in paths {
        let Some(item) = item.as_object() else {
            continue;
        };
        for method in HTTP_METHODS {
            if item.contains_key(*method) {
                operations.insert(format!("{} {path}", method.to_ascii_uppercase()));
            }
        }
    }
    operations
}

fn engine() -> MockVendorEngine {
    MockVendorEngine::from_embedded().expect("the embedded mock catalog must parse")
}

/// Replaces `{param}` in a contract path with a concrete value.
fn concrete_path(template: &str) -> String {
    let mut output = String::with_capacity(template.len() + 8);
    let mut rest = template;
    while let Some(open) = rest.find('{') {
        output.push_str(&rest[..open]);
        let after = &rest[open + 1..];
        let Some(close) = after.find('}') else {
            output.push_str(rest);
            return output;
        };
        let name = &after[..close];
        output.push_str(&parameter_value(name));
        rest = &after[close + 1..];
    }
    output.push_str(rest);
    output
}

fn parameter_value(name: &str) -> String {
    match name {
        "model" | "model_id" => "mock-model".to_owned(),
        "mode" => "mock-mode".to_owned(),
        "voice_id" => "mock-voice".to_owned(),
        value if value == "id" || value.ends_with("_id") => format!("mock-{value}-value"),
        value => format!("mock-{value}-value"),
    }
}

fn assert_no_markers(value: &Value, operation: &str) {
    match value {
        Value::String(text) => {
            assert!(
                !text.starts_with("<mock:"),
                "{operation} still carries the un-substituted marker {text}"
            );
        }
        Value::Array(items) => {
            for item in items {
                assert_no_markers(item, operation);
            }
        }
        Value::Object(map) => {
            for (_, child) in map {
                assert_no_markers(child, operation);
            }
        }
        _ => {}
    }
}

#[test]
fn every_published_open_api_operation_has_a_mock_entry() {
    let contract = load_contract();
    let published = published_operations(&contract);
    let engine = engine();
    let catalog = engine.catalog();

    let catalogued: BTreeSet<String> = catalog
        .operations()
        .iter()
        .map(|operation| format!("{} {}", operation.method, operation.path))
        .collect();

    let missing: Vec<&String> = published.difference(&catalogued).collect();
    let stale: Vec<&String> = catalogued.difference(&published).collect();
    assert!(
        missing.is_empty(),
        "{} published open-api operation(s) have no mock catalog entry: {missing:?}",
        missing.len()
    );
    assert!(
        stale.is_empty(),
        "{} mock catalog entries are no longer published by the contract: {stale:?}",
        stale.len()
    );
    assert_eq!(published.len(), catalog.len());
    assert_eq!(published.len(), catalog.operation_count);
}

#[test]
fn every_catalog_entry_answers_its_contract_shape() {
    let engine = engine();
    let mut failures = Vec::new();
    for operation in engine.catalog().operations() {
        let path = concrete_path(&operation.path);
        let body = json!({"model": "mock-request-model", "prompt": "hello mock"});
        let request = MockRequest::new(&operation.method, &path)
            .with_body(&body)
            .with_account("mock-vendor", 1)
            .with_request_id("req-test");
        let response = engine.respond(&request);
        if !response.matched {
            failures.push(format!(
                "{} {} was not matched by the engine",
                operation.method, operation.path
            ));
            continue;
        }
        if response.status_code != operation.status {
            failures.push(format!(
                "{} {} answered {} instead of {}",
                operation.method, operation.path, response.status_code, operation.status
            ));
        }
        if operation.binary {
            if response.body_bytes.is_none()
                || response.content_type.as_deref() != Some(operation.content_type.as_str())
            {
                failures.push(format!(
                    "{} {} is a binary operation without a binary payload",
                    operation.method, operation.path
                ));
            }
            continue;
        }
        match response.body.as_ref() {
            Some(value) => {
                assert_no_markers(value, &format!("{} {}", operation.method, operation.path))
            }
            None if operation.status != 204 => failures.push(format!(
                "{} {} returned no JSON body",
                operation.method, operation.path
            )),
            None => {}
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

#[test]
fn streaming_operations_render_stream_frames() {
    let engine = engine();
    for operation in engine
        .catalog()
        .operations()
        .iter()
        .filter(|operation| operation.streaming)
    {
        let path = concrete_path(&operation.path);
        let request = MockRequest::new(&operation.method, &path)
            .with_stream(true)
            .with_request_id("req-stream");
        let response = engine.respond(&request);
        assert!(
            response.is_streaming(),
            "{} {} declares streaming but rendered no stream body",
            operation.method,
            operation.path
        );
        let stream = response.stream.as_ref().expect("stream body");
        assert!(!stream.text().is_empty());
        if stream.content_type() == "text/event-stream" {
            assert!(stream.text().contains("data: "));
        }
    }
}

#[test]
fn chat_stream_carries_usage_and_a_done_frame() {
    let engine = engine();
    let body = json!({"model": "mock-request-model", "stream": true});
    let request = MockRequest::new("POST", "/v1/chat/completions")
        .with_body(&body)
        .with_stream(true)
        .with_request_id("req-chat");
    let response = engine.respond(&request);
    let stream = response.stream.as_ref().expect("chat completion stream");
    let text = stream.text();
    assert!(text.contains("\"chat.completion.chunk\""));
    assert!(text.contains("\"usage\""));
    assert!(text.contains("data: [DONE]"));
    assert!(text.contains("mock-request-model"));
}

#[test]
fn non_streaming_operations_never_render_frames() {
    let engine = engine();
    let request = MockRequest::new("GET", "/v1/models").with_stream(true);
    let response = engine.respond(&request);
    assert!(response.matched);
    assert!(!response.is_streaming());
    assert!(response.body.is_some());
}

#[test]
fn unknown_paths_answer_404_with_the_unmatched_marker() {
    let engine = engine();
    let response = engine.respond(&MockRequest::new("POST", "/v1/not-a-published-operation"));
    assert!(!response.matched);
    assert_eq!(404, response.status_code);
    assert_eq!(Some("unmatched"), response.header("x-mock-vendor"));
    assert_eq!(
        Some("mock_operation_not_found"),
        response
            .body
            .as_ref()
            .and_then(|body| body.pointer("/error/code"))
            .and_then(Value::as_str)
    );
}

#[test]
fn identical_requests_produce_identical_bodies() {
    let engine = engine();
    let body = json!({"model": "mock-request-model"});
    let request = MockRequest::new("POST", "/v1/images/generations")
        .with_body(&body)
        .with_account("openai", 7)
        .with_request_id("req-stable");
    let first = engine.respond(&request);
    let second = engine.respond(&request);
    assert_eq!(first.body, second.body);
}

#[test]
fn resource_reads_echo_the_requested_identifier() {
    let engine = engine();
    let response = engine.respond(&MockRequest::new("GET", "/v1/files/file_abc123"));
    let body = response.body.expect("file object body");
    assert_eq!(Some("file_abc123"), body.get("id").and_then(Value::as_str));
    assert_eq!(
        Some("file"),
        body.get("object").and_then(Value::as_str),
        "the contract declares the object discriminator"
    );
}

#[test]
fn token_operations_carry_billable_usage() {
    let engine = engine();
    let body = json!({"model": "mock-request-model", "input": "hello"});
    let response = engine.respond(&MockRequest::new("POST", "/v1/embeddings").with_body(&body));
    let usage = response
        .body
        .as_ref()
        .and_then(|body| body.get("usage"))
        .expect("embeddings usage");
    assert_eq!(Some(48), usage.get("total_tokens").and_then(Value::as_i64));
}

#[test]
fn binary_operations_answer_the_declared_media_type() {
    let engine = engine();
    let response = engine.respond(&MockRequest::new("POST", "/elevenlabs/v1/music"));
    assert_eq!(
        Some("audio/mpeg"),
        response.content_type.as_deref(),
        "binary audio must answer the media type the contract declares"
    );
    assert!(response.body_bytes.is_some());
}

fn published_operation_id(engine: &MockVendorEngine, method: &str, path: &str) -> String {
    engine
        .catalog()
        .operations()
        .iter()
        .find(|operation| operation.method == method && operation.path == path)
        .unwrap_or_else(|| panic!("the catalog must publish {method} {path}"))
        .operation_id
        .clone()
}

#[test]
fn provider_native_requests_match_the_namespace_stripped_vendor_operation() {
    let engine = engine();
    // The gateway strips the vendor namespace before dialling the vendor, so a
    // Kling create reaches the dispatcher as `/v1/videos/generations`.
    let response = engine
        .respond(&MockRequest::new("POST", "/v1/videos/generations").with_account("kling", 1));
    assert_eq!(
        Some(published_operation_id(
            &engine,
            "POST",
            "/kling/v1/videos/generations"
        )),
        response.operation_id,
        "kling must not inherit the OpenAI-compatible video shape"
    );
}

#[test]
fn stripped_paths_that_collide_resolve_by_supplier() {
    let engine = engine();
    for (supplier, path, method, expected) in [
        ("anthropic", "/v1/files", "GET", "/anthropic/v1/files"),
        ("openai", "/v1/files", "GET", "/v1/files"),
        (
            "volcengine",
            "/api/v3/contents/generations/tasks",
            "POST",
            "/volcengine/api/v3/contents/generations/tasks",
        ),
        (
            "bytedance",
            "/api/v3/contents/generations/tasks",
            "POST",
            "/bytedance/api/v3/contents/generations/tasks",
        ),
    ] {
        let response = engine.respond(&MockRequest::new(method, path).with_account(supplier, 1));
        assert_eq!(
            Some(published_operation_id(&engine, method, expected)),
            response.operation_id,
            "{supplier} must resolve to {expected}"
        );
    }
}

#[test]
fn an_unknown_supplier_still_resolves_an_unambiguous_stripped_path() {
    let engine = engine();
    let response =
        engine.respond(&MockRequest::new("GET", "/v1/models/mock").with_account("custom-relay", 1));
    assert!(
        response.matched,
        "an unambiguous stripped path must still match"
    );
}
