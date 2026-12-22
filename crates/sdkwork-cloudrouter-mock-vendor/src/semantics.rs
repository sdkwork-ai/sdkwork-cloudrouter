use serde_json::{Map, Value};

use crate::catalog::MockOperation;
use crate::engine::MockVendorOptions;

/// Applies the response mutations a real vendor's success body would carry.
///
/// The schema-derived sample is structurally correct but semantically neutral:
/// it fills every property, including nullable failure fields (`error`,
/// `last_error`, `failure`), numeric success codes as `1`, and the first enum
/// value for task states. Downstream consumers read those fields literally:
///
/// * the media/result-count billing path waives a 2xx that carries a non-null
///   `error`, so a mocked video download would silently not be charged;
/// * the async reconciler only treats `completed` / `ended` / numeric `1` as a
///   terminal success, so a mocked batch would poll forever.
///
/// This pass keeps the vendor-aligned shape while making the body say what a
/// real successful call says.
pub(crate) fn apply_success_semantics(
    operation: &MockOperation,
    body: &mut Value,
    options: &MockVendorOptions,
) {
    let Value::Object(map) = body else {
        return;
    };
    clear_failure_fields(map);
    zero_success_codes(map);
    apply_status_profile(operation, map, options);
}

fn clear_failure_fields(map: &mut Map<String, Value>) {
    for key in [
        "error",
        "Error",
        "last_error",
        "failure",
        "failure_reason",
        "failureCode",
    ] {
        if map.get(key).is_some_and(|value| !value.is_null()) {
            map.insert(key.to_owned(), Value::Null);
        }
    }
}

fn zero_success_codes(map: &mut Map<String, Value>) {
    // Every vendor error envelope in the open-api contract reports success as
    // zero: OpenAI-compatible `code`, PixVerse `ErrCode`, MiniMax
    // `base_resp.status_code`, and DashScope-style `output.code`.
    for key in ["code", "ErrCode"] {
        if let Some(value) = map.get_mut(key) {
            if value.is_i64() || value.is_u64() {
                *value = Value::from(0);
            }
        }
    }
    for container in ["output", "Resp", "resp", "base_resp"] {
        let Some(Value::Object(inner)) = map.get_mut(container) else {
            continue;
        };
        for key in ["code", "ErrCode", "status_code"] {
            if let Some(value) = inner.get_mut(key) {
                if value.is_i64() || value.is_u64() {
                    *value = Value::from(0);
                }
            }
        }
    }
}

fn apply_status_profile(
    operation: &MockOperation,
    map: &mut Map<String, Value>,
    options: &MockVendorOptions,
) {
    let method = operation.method.as_str();
    match (method, operation.path.as_str()) {
        // OpenAI async management objects: the reconciler reads `completed`,
        // never `succeeded`.
        ("GET", "/v1/batches/{batch_id}") => {
            set_status(map, "completed");
            ensure_string(map, "output_file_id", &mock_resource_id("output_file_id"));
        }
        ("GET", "/v1/responses/{response_id}") => set_status(map, "completed"),
        ("GET", "/v1/threads/{thread_id}/runs/{run_id}") => set_status(map, "completed"),
        ("GET", "/v1/vector_stores/{vector_store_id}/file_batches/{batch_id}") => {
            set_status(map, "completed");
        }
        ("GET", "/v1/vector_stores/{vector_store_id}/file_batches/{batch_id}/files") => {
            set_file_usage_bytes(map, 1024);
        }
        // Anthropic batches finish with `ended` and hand back a result file.
        ("GET", "/anthropic/v1/messages/batches/{batch_id}")
        | ("GET", "/v1/messages/batches/{batch_id}") => {
            map.insert("processing_status".to_owned(), Value::from("ended"));
            let results_url = format!(
                "{}/v1/files/{}/content",
                options.asset_base_url.trim_end_matches('/'),
                mock_resource_id("results")
            );
            map.insert("results_url".to_owned(), Value::from(results_url));
        }
        // Media vendors spell terminal success differently; pin the spelling
        // their own poll parser recognizes.
        ("GET", "/kling/v1/videos/generations/{task_id}")
        | ("GET", "/v1/videos/text2video/{task_id}")
        | ("GET", "/kling/v1/audio/text-to-audio/{task_id}")
        | ("GET", "/v1/audio/text-to-audio/{task_id}") => set_status(map, "succeed"),
        // Kling's IMAGE task envelope wraps the record in `data` and spells the
        // terminal state as `task_status: "succeed"`. The generations image
        // adapter polls `/kling/v1/tasks/{task_id}` until that nested field is
        // terminal, so a mock that leaves the schema's first enum value
        // ("submitted") makes every Kling image poll forever.
        ("POST", "/kling/v1/images/generations")
        | ("GET", "/kling/v1/tasks/{task_id}")
        | ("GET", "/v1/images/generations/{task_id}") => {
            if let Some(Value::Object(data)) = map.get_mut("data") {
                data.insert("task_status".to_owned(), Value::from("succeed"));
                data.insert("task_status_msg".to_owned(), Value::from(""));
            }
        }
        // Google Veo is a long-running operation: the generations video adapter
        // treats `done: false` as pending and re-polls the operation name. The
        // schema-derived sample flips every boolean to false, so finish the
        // operation (with the generated sample already present) on both the
        // create and the operations query surfaces.
        ("POST", "/google/v1beta/models/{model}:generateVideos")
        | ("POST", "/v1beta/models/{model}:predictLongRunning")
        | ("GET", "/google/v1beta/models/{model}/operations/{operation_id}")
        | ("GET", "/v1beta/models/{model}/operations/{operation_id}") => {
            map.insert("done".to_owned(), Value::from(true));
        }
        // MiniMax music is synchronous on this surface: `data.status` 2 means
        // finished, 1 means in progress. The generations music adapter rejects
        // any non-terminal status (there is no polling handle), so a mock that
        // emits the schema's first enum value fails every MiniMax music run.
        ("POST", "/minimax/v1/music_generation") | ("POST", "/v1/music_generation") => {
            if let Some(Value::Object(data)) = map.get_mut("data") {
                data.insert("status".to_owned(), Value::from(2));
            }
        }
        ("GET", "/vidu/ent/v2/tasks/{task_id}/creations")
        | ("GET", "/ent/v2/tasks/{task_id}/creations") => {
            map.insert("state".to_owned(), Value::from("success"));
            map.insert("err_code".to_owned(), Value::from(""));
        }
        ("GET", "/runway/v1/tasks/{task_id}") => set_status(map, "SUCCEEDED"),
        ("GET", "/luma_ai/dream-machine/v1/generations/{generation_id}")
        | ("GET", "/dream-machine/v1/generations/{generation_id}") => {
            map.insert("state".to_owned(), Value::from("completed"));
        }
        ("GET", "/pixverse/openapi/v2/video/result/{video_id}")
        | ("GET", "/openapi/v2/video/result/{video_id}") => {
            map.insert("ErrCode".to_owned(), Value::from(0));
            if let Some(Value::Object(resp)) = map.get_mut("Resp") {
                resp.insert("status".to_owned(), Value::from(1));
            }
        }
        ("GET", "/minimax/v1/query/video_generation")
        | ("GET", "/v1/query/video_generation") => {
            set_status(map, "Success");
            if let Some(Value::Object(base)) = map.get_mut("base_resp") {
                base.insert("status_code".to_owned(), Value::from(0));
            }
        }
        ("GET", "/bytedance/api/v3/contents/generations/tasks/{task_id}")
        | ("GET", "/volcengine/api/v3/contents/generations/tasks/{task_id}") => {
            set_status(map, "succeeded");
        }
        _ => {}
    }
}

fn set_status(map: &mut Map<String, Value>, status: &str) {
    if map.contains_key("status") {
        map.insert("status".to_owned(), Value::from(status));
    }
}

fn ensure_string(map: &mut Map<String, Value>, key: &str, fallback: &str) {
    let present = map
        .get(key)
        .and_then(Value::as_str)
        .is_some_and(|value| !value.trim().is_empty());
    if !present {
        map.insert(key.to_owned(), Value::from(fallback));
    }
}

fn set_file_usage_bytes(map: &mut Map<String, Value>, bytes: i64) {
    let Some(Value::Array(items)) = map.get_mut("data") else {
        return;
    };
    for item in items {
        if let Value::Object(item) = item {
            item.insert("usage_bytes".to_owned(), Value::from(bytes));
        }
    }
}

fn mock_resource_id(kind: &str) -> String {
    format!("mock_{kind}_0000000000000001")
}

/// Renders a batch result file the gateway's reconciliation can parse.
///
/// `openai` result files are JSONL of completed chat rows; Anthropic result
/// files are JSONL of succeeded message rows. Both must name a priced model,
/// which is why the caller passes the model captured from the same account's
/// last request (or a configurable default).
pub(crate) fn batch_result_file(kind: BatchFileKind, model: &str) -> Vec<u8> {
    match kind {
        BatchFileKind::OpenAi => format!(
            "{}\n",
            serde_json::json!({
                "custom_id": "mock-request-1",
                "response": {
                    "status_code": 200,
                    "body": {
                        "model": model,
                        "object": "chat.completion",
                        "usage": {
                            "prompt_tokens": 32,
                            "completion_tokens": 16,
                            "total_tokens": 48
                        }
                    }
                },
                "error": null
            })
        )
        .into_bytes(),
        BatchFileKind::Anthropic => format!(
            "{}\n",
            serde_json::json!({
                "custom_id": "mock-request-1",
                "result": {
                    "type": "succeeded",
                    "message": {
                        "model": model,
                        "usage": {
                            "input_tokens": 32,
                            "output_tokens": 16
                        }
                    }
                }
            })
        )
        .into_bytes(),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum BatchFileKind {
    OpenAi,
    Anthropic,
}
