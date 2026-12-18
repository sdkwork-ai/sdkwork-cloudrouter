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

fn response_body(engine: &MockVendorEngine, method: &str, path: &str, supplier: &str) -> Value {
    let response = engine.respond(&MockRequest::new(method, path).with_account(supplier, 1));
    assert!(response.matched, "{method} {path} must be mockable");
    response.body.unwrap_or(Value::Null)
}

#[test]
fn successful_media_bodies_do_not_report_a_business_failure() {
    let engine = engine();
    // Kling/Ark carry a nullable `error` object in the contract; a schema-faithful
    // success body must leave it null, otherwise the media billing path waives
    // the charge as a provider business failure.
    for (path, supplier) in [
        ("/kling/v1/videos/generations/task_1", "kling"),
        (
            "/bytedance/api/v3/contents/generations/tasks/task_1",
            "bytedance",
        ),
    ] {
        let body = response_body(&engine, "GET", path, supplier);
        assert!(
            body.get("error").is_none_or(Value::is_null),
            "{supplier} success body must not carry an error: {body}"
        );
    }
    // PixVerse reports success through numeric codes: ErrCode 0 + Resp.status 1.
    let pixverse = response_body(
        &engine,
        "GET",
        "/pixverse/openapi/v2/video/result/video_1",
        "pixverse",
    );
    assert_eq!(Some(0), pixverse.get("ErrCode").and_then(Value::as_i64));
    assert!(
        pixverse.get("Error").is_none_or(Value::is_null),
        "PixVerse success must not carry the error envelope: {pixverse}"
    );
    assert_eq!(
        Some(1),
        pixverse.pointer("/Resp/status").and_then(Value::as_i64)
    );
    // MiniMax success code lives in base_resp.
    let minimax = response_body(
        &engine,
        "GET",
        "/minimax/v1/query/video_generation",
        "minimax",
    );
    assert_eq!(
        Some(0),
        minimax
            .pointer("/base_resp/status_code")
            .and_then(Value::as_i64)
    );
}

/// `/playground/generate` reaches the generations provider adapter through the
/// mock vendor. Each media surface must answer what the adapter's poll and
/// terminal parsers expect, or a local run never completes even though the
/// mock "answered".
#[test]
fn playground_generation_media_operations_finish_successfully() {
    let engine = engine();

    // Kling image: the wrapped task envelope, with the nested `task_status`
    // the image adapter polls. Schema's first enum value is "submitted".
    let kling_create = response_body(&engine, "POST", "/kling/v1/images/generations", "kling");
    assert_eq!(Some(0), kling_create.get("code").and_then(Value::as_i64));
    assert_eq!(
        Some("succeed"),
        kling_create
            .pointer("/data/task_status")
            .and_then(Value::as_str),
        "a Kling image create must finish: {kling_create}"
    );
    let kling_query = response_body(&engine, "GET", "/kling/v1/tasks/task_1", "kling");
    assert_eq!(
        Some("succeed"),
        kling_query
            .pointer("/data/task_status")
            .and_then(Value::as_str),
        "a Kling image query must finish: {kling_query}"
    );
    assert!(
        kling_query
            .pointer("/data/task_result/images/0/url")
            .and_then(Value::as_str)
            .is_some_and(|value| !value.is_empty()),
        "the finished Kling image task must carry a result url: {kling_query}"
    );
    assert!(kling_query.get("error").is_none_or(Value::is_null));

    // Google Veo is a long-running operation: `done` must be true for both the
    // create and the operations query, with a generated sample present.
    for (method, path) in [
        (
            "POST",
            "/google/v1beta/models/veo-3.1-generate-preview:generateVideos",
        ),
        (
            "GET",
            "/google/v1beta/models/veo-3.1-generate-preview/operations/op_1",
        ),
    ] {
        let body = response_body(&engine, method, path, "google");
        assert_eq!(
            Some(true),
            body.get("done").and_then(Value::as_bool),
            "{method} {path} must finish the Veo operation: {body}"
        );
        assert!(
            body.get("error").is_none_or(Value::is_null),
            "{method} {path} must not carry a success error: {body}"
        );
        assert!(
            body.pointer("/response/generateVideoResponse/generatedSamples/0/video/uri")
                .and_then(Value::as_str)
                .is_some_and(|uri| !uri.is_empty()),
            "{method} {path} must carry a generated video uri: {body}"
        );
    }

    // MiniMax music is synchronous on the URL output surface: data.status 2
    // means finished (1 means in progress), and the adapter rejects anything
    // else because there is no polling handle for it.
    let minimax = response_body(&engine, "POST", "/minimax/v1/music_generation", "minimax");
    assert_eq!(
        Some(2),
        minimax.pointer("/data/status").and_then(Value::as_i64),
        "a MiniMax music success must be terminal: {minimax}"
    );
    assert!(
        minimax
            .pointer("/data/audio")
            .and_then(Value::as_str)
            .is_some_and(|value| !value.is_empty()),
        "a MiniMax music success must carry an audio locator: {minimax}"
    );
}

#[test]
fn async_terminal_statuses_match_the_gateway_reconciler() {
    let engine = engine();
    for (method, path, supplier, field, expected) in [
        (
            "GET",
            "/v1/batches/batch_1",
            "openai",
            "status",
            "completed",
        ),
        (
            "GET",
            "/v1/responses/response_1",
            "openai",
            "status",
            "completed",
        ),
        (
            "GET",
            "/v1/threads/thread_1/runs/run_1",
            "openai",
            "status",
            "completed",
        ),
        (
            "GET",
            "/v1/vector_stores/store_1/file_batches/batch_1",
            "openai",
            "status",
            "completed",
        ),
        (
            "GET",
            "/anthropic/v1/messages/batches/batch_1",
            "anthropic",
            "processing_status",
            "ended",
        ),
        (
            "GET",
            "/kling/v1/videos/generations/task_1",
            "kling",
            "status",
            "succeed",
        ),
        (
            "GET",
            "/vidu/ent/v2/tasks/task_1/creations",
            "vidu",
            "state",
            "success",
        ),
        (
            "GET",
            "/runway/v1/tasks/task_1",
            "runway",
            "status",
            "SUCCEEDED",
        ),
        (
            "GET",
            "/luma_ai/dream-machine/v1/generations/generation_1",
            "luma_ai",
            "state",
            "completed",
        ),
        (
            "GET",
            "/minimax/v1/query/video_generation",
            "minimax",
            "status",
            "Success",
        ),
        (
            "GET",
            "/volcengine/api/v3/contents/generations/tasks/task_1",
            "volcengine",
            "status",
            "succeeded",
        ),
    ] {
        let body = response_body(&engine, method, path, supplier);
        assert_eq!(
            Some(expected),
            body.get(field).and_then(Value::as_str),
            "{method} {path} is not terminal for the gateway reconciler: {body}"
        );
    }
    // Anthropic hands the reconciler a result file to download.
    let batch = response_body(
        &engine,
        "GET",
        "/anthropic/v1/messages/batches/batch_1",
        "anthropic",
    );
    let results_url = batch
        .get("results_url")
        .and_then(Value::as_str)
        .expect("completed Anthropic batch must carry results_url");
    assert!(
        results_url.contains("/v1/files/mock_results_"),
        "results_url must point at the mock result file: {results_url}"
    );
    // OpenAI batches must name the file whose rows settle the batch.
    let batch = response_body(&engine, "GET", "/v1/batches/batch_1", "openai");
    assert!(
        batch
            .get("output_file_id")
            .and_then(Value::as_str)
            .is_some_and(|id| id.starts_with("mock_output_file_id_")),
        "completed OpenAI batch must carry a mock output file id: {batch}"
    );
}

#[test]
fn batch_result_files_are_billable_usage_rows() {
    let engine = engine();
    // The model is captured from the account's last request, because a batch
    // create body itself carries no model to price the result rows against.
    let chat = json!({"model": "openai/gpt-4o-mini", "messages": []});
    let _ = engine.respond(
        &MockRequest::new("POST", "/v1/chat/completions")
            .with_body(&chat)
            .with_account("openai", 1),
    );

    let response = engine.respond(
        &MockRequest::new("GET", "/v1/files/mock_output_file_id_test/content")
            .with_account("openai", 1),
    );
    let bytes = response.body_bytes.expect("batch result bytes");
    let text = String::from_utf8(bytes).expect("batch result is UTF-8 JSONL");
    let line: Value = serde_json::from_str(text.trim()).expect("batch result line is JSON");
    assert_eq!(
        Some("openai/gpt-4o-mini"),
        line.pointer("/response/body/model").and_then(Value::as_str)
    );
    assert_eq!(
        Some(32),
        line.pointer("/response/body/usage/prompt_tokens")
            .and_then(Value::as_i64)
    );
    assert_eq!(
        Some("chat.completion"),
        line.pointer("/response/body/object")
            .and_then(Value::as_str)
    );

    let response = engine.respond(
        &MockRequest::new("GET", "/v1/files/mock_results_0000000000000001/content")
            .with_account("anthropic", 2),
    );
    let bytes = response.body_bytes.expect("anthropic result bytes");
    let text = String::from_utf8(bytes).expect("anthropic result is UTF-8 JSONL");
    let line: Value = serde_json::from_str(text.trim()).expect("result line is JSON");
    assert_eq!(
        Some("succeeded"),
        line.pointer("/result/type").and_then(Value::as_str)
    );
    assert_eq!(
        Some(32),
        line.pointer("/result/message/usage/input_tokens")
            .and_then(Value::as_i64)
    );
}

#[test]
fn plain_file_downloads_stay_opaque_bytes() {
    let engine = engine();
    let response = engine
        .respond(&MockRequest::new("GET", "/v1/files/file_abc/content").with_account("openai", 1));
    let bytes = response.body_bytes.expect("plain file bytes");
    assert_eq!(
        "SDKWORK-MOCK-VENDOR-BINARY".as_bytes(),
        bytes.as_slice(),
        "a non-batch file must not be turned into JSONL"
    );
}

#[test]
fn vector_store_file_rows_carry_billable_bytes() {
    let engine = engine();
    let body = response_body(
        &engine,
        "GET",
        "/v1/vector_stores/store_1/file_batches/batch_1/files",
        "openai",
    );
    let bytes = body
        .pointer("/data/0/usage_bytes")
        .and_then(Value::as_i64)
        .expect("vector store file row carries usage_bytes");
    assert!(bytes > 0, "storage reconciliation must see a billable size");
}
