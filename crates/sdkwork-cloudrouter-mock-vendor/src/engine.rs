use std::collections::BTreeMap;
use std::sync::Mutex;

use serde_json::{json, Map, Value};

use crate::catalog::{MockCatalog, MockOperation};
use crate::matcher::PathTemplate;
use crate::request::MockRequest;
use crate::response::MockResponse;
use crate::semantics::{apply_success_semantics, batch_result_file, BatchFileKind};
use crate::sse;

/// Marker the generated catalog writes for identifier fields.
const ID_MARKER: &str = "<mock:id>";
/// Prefix of a request-echo marker (`<mock:echo:model>`).
const ECHO_MARKER_PREFIX: &str = "<mock:echo:";
/// Epoch every generated timestamp reports (2026-01-01T00:00:00Z).
const MOCK_EPOCH_SECONDS: i64 = 1_767_225_600;
/// Request fields echoed back into a vendor-shaped response.
const ECHO_FIELDS: &[&str] = &[
    "model",
    "prompt",
    "size",
    "seconds",
    "duration",
    "voice",
    "voice_id",
    "text",
    "input",
    "language",
    "format",
    "quality",
    "style",
    "negative_prompt",
    "aspect_ratio",
    "resolution",
    "seed",
    "n",
    "instruction",
    "image",
    "image_url",
    "reference_image",
];
/// Hard depth bound for response materialisation.
const MAX_MATERIALIZE_DEPTH: usize = 24;

/// Runtime knobs for the mock engine.
#[derive(Debug, Clone)]
pub struct MockVendorOptions {
    /// Host used for generated media/asset URLs.
    pub asset_base_url: String,
    /// Whether responses carry the `x-mock-*` diagnostic headers.
    pub include_diagnostic_headers: bool,
    /// Model used for a simulated OpenAI batch result file when the account has
    /// no earlier request to borrow a model from.
    pub batch_model: String,
    /// Model used for a simulated Anthropic batch result file.
    pub anthropic_batch_model: String,
}

impl Default for MockVendorOptions {
    fn default() -> Self {
        Self {
            asset_base_url: "https://mock.sdkwork.local".to_owned(),
            include_diagnostic_headers: true,
            batch_model: "gpt-4o-mini".to_owned(),
            anthropic_batch_model: "claude-3-5-sonnet-latest".to_owned(),
        }
    }
}

/// Per-engine state that makes the mock behave like a stateful vendor.
///
/// Today it remembers the last model each account requested: batch result files
/// must name the model whose usage they report so the settlement layer can
/// price the rows, and a batch create request itself carries no model.
#[derive(Debug, Default)]
struct MockState {
    last_model_by_account: BTreeMap<i64, String>,
}

#[derive(Debug)]
struct CompiledOperation {
    operation: MockOperation,
    /// The published open-api path (`/kling/v1/videos/generations`).
    template: PathTemplate,
    /// The path the gateway actually dials: the vendor namespace is stripped
    /// for provider-native routes (`/v1/videos/generations`).
    stripped_template: PathTemplate,
}

/// Answers provider calls with vendor-aligned mock payloads.
#[derive(Debug)]
pub struct MockVendorEngine {
    catalog: MockCatalog,
    operations_by_method: BTreeMap<String, Vec<CompiledOperation>>,
    options: MockVendorOptions,
    state: Mutex<MockState>,
}

impl MockVendorEngine {
    /// Builds an engine from the catalog embedded in the binary.
    ///
    /// # Errors
    ///
    /// Returns a message when the embedded catalog cannot be parsed.
    pub fn from_embedded() -> Result<Self, &'static str> {
        let catalog = MockCatalog::embedded()?;
        Ok(Self::from_catalog(catalog.clone()))
    }

    /// Builds an engine from an explicit catalog (tests, replay tooling).
    #[must_use]
    pub fn from_catalog(catalog: MockCatalog) -> Self {
        let mut operations_by_method: BTreeMap<String, Vec<CompiledOperation>> = BTreeMap::new();
        for operation in catalog.operations() {
            operations_by_method
                .entry(operation.method.to_ascii_uppercase())
                .or_default()
                .push(CompiledOperation {
                    operation: operation.clone(),
                    template: PathTemplate::new(operation.path.as_str()),
                    stripped_template: PathTemplate::new(stripped_vendor_path(
                        operation.path.as_str(),
                        operation.vendor.as_str(),
                    )),
                });
        }
        Self {
            catalog,
            operations_by_method,
            options: MockVendorOptions::default(),
            state: Mutex::new(MockState::default()),
        }
    }

    /// Replaces the runtime options.
    #[must_use]
    pub fn with_options(mut self, options: MockVendorOptions) -> Self {
        self.options = options;
        self
    }

    /// The catalog the engine answers from.
    #[must_use]
    pub fn catalog(&self) -> &MockCatalog {
        &self.catalog
    }

    /// Answers one provider call.
    #[must_use]
    pub fn respond(&self, request: &MockRequest<'_>) -> MockResponse {
        let method = request.method.trim().to_ascii_uppercase();
        let path = normalize_path(request.path);
        let Some((operation, params)) = self.find(&method, &path, request.supplier_code) else {
            return MockResponse::unmatched(&method, &path);
        };
        if let Some(model) = request
            .body
            .and_then(|body| body.get("model"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|model| !model.is_empty())
        {
            if let Ok(mut state) = self.state.lock() {
                state
                    .last_model_by_account
                    .insert(request.account_id, model.to_owned());
            }
        }
        let context =
            MaterializeContext::new(&self.options, request, &path, &method, &operation, &params);
        let mut body = operation.body.clone();
        if let Some(body) = body.as_mut() {
            materialize_value(body, &context, None, 0);
            echo_request_fields(body, request, 0);
            inject_usage(body, &operation, request, &context);
            apply_success_semantics(&operation, body, &self.options);
        }

        let streaming_requested = request.stream || request.accepts_event_stream();
        let stream = streaming_requested
            .then(|| sse::render(&operation, body.as_ref(), &context))
            .flatten();
        let file_bytes = self.mock_file_content(&path, request);
        let mut headers = Vec::new();
        if self.options.include_diagnostic_headers {
            headers.push(("x-mock-vendor".to_owned(), "true".to_owned()));
            headers.push((
                "x-mock-operation".to_owned(),
                operation.operation_id.clone(),
            ));
            headers.push(("x-mock-account".to_owned(), request.account_id.to_string()));
        }

        let (status_code, content_type, body, body_bytes) = if let Some(stream) = &stream {
            (
                operation.status,
                Some(stream.content_type().to_owned()),
                None,
                None,
            )
        } else if let Some(bytes) = file_bytes {
            (
                operation.status,
                Some(operation.content_type.clone()),
                None,
                Some(bytes),
            )
        } else if operation.binary {
            (
                operation.status,
                Some(operation.content_type.clone()),
                None,
                Some(binary_payload(&operation.content_type).as_bytes().to_vec()),
            )
        } else if body.is_none() {
            (operation.status, None, None, None)
        } else {
            (
                operation.status,
                Some(operation.content_type.clone()),
                body,
                None,
            )
        };

        MockResponse {
            matched: true,
            operation_id: Some(operation.operation_id.clone()),
            status_code,
            content_type,
            body,
            body_bytes,
            stream,
            headers,
        }
    }

    /// Renders a batch result file when the mock itself minted the file id.
    ///
    /// `output_file_id` values are minted by this engine as
    /// `mock_output_file_id_*`; Anthropic batch `results_url` values point at a
    /// `mock_results_*` file. Any other file id stays an opaque byte payload, so
    /// a plain file download is not turned into JSONL.
    fn mock_file_content(&self, path: &str, request: &MockRequest<'_>) -> Option<Vec<u8>> {
        let file_id = path.strip_prefix("/v1/files/")?.strip_suffix("/content")?;
        let (kind, default_model) = if file_id.starts_with("mock_output_file_id_") {
            (BatchFileKind::OpenAi, &self.options.batch_model)
        } else if file_id.starts_with("mock_results_") {
            (
                BatchFileKind::Anthropic,
                &self.options.anthropic_batch_model,
            )
        } else {
            return None;
        };
        let model = self
            .state
            .lock()
            .ok()
            .and_then(|state| {
                state
                    .last_model_by_account
                    .get(&request.account_id)
                    .cloned()
            })
            .unwrap_or_else(|| default_model.clone());
        Some(batch_result_file(kind, model.as_str()))
    }

    fn find(
        &self,
        method: &str,
        path: &str,
        supplier_code: &str,
    ) -> Option<(MockOperation, Vec<(String, String)>)> {
        let candidates = self.operations_by_method.get(method)?;
        let segment_count = path.split('/').filter(|part| !part.is_empty()).count();
        let supplier_code = supplier_code.trim();
        // Provider-native invocations reach the dispatcher with the vendor
        // namespace stripped (`/kling/v1/videos/generations` arrives as
        // `/v1/videos/generations`). Prefer the supplier's own operation on the
        // dialled path before falling back to the published full path: the
        // stripped surface is ambiguous (`/v1/files` is both OpenAI's and
        // Anthropic's), and answering the wrong vendor's shape silently breaks
        // usage extraction.
        if !supplier_code.is_empty() {
            if let Some(found) = best_match(candidates, |candidate| {
                candidate.stripped_template.matches(path).filter(|_| {
                    candidate
                        .operation
                        .vendor
                        .eq_ignore_ascii_case(supplier_code)
                })
            }) {
                return Some(found);
            }
        }
        // The published path covers the OpenAI-compatible surface and any
        // provider-native request that was not namespace-stripped.
        if let Some(found) = best_match(candidates, |candidate| candidate.template.matches(path)) {
            return Some(found);
        }
        // Last resort: a stripped path published by exactly one vendor.
        let stripped_matches: Vec<&CompiledOperation> = candidates
            .iter()
            .filter(|candidate| {
                candidate.stripped_template.segment_count() == segment_count
                    && candidate.stripped_template.matches(path).is_some()
            })
            .collect();
        if stripped_matches.len() == 1 {
            let candidate = stripped_matches[0];
            let params = candidate.stripped_template.matches(path)?;
            return Some((candidate.operation.clone(), params));
        }
        None
    }
}

/// Finds the best literal-first match among the candidates that satisfy
/// `matches`.
///
/// A literal segment always wins over a parameterised one: the contract
/// publishes both `/v1/threads/runs` and `/v1/threads/{thread_id}`, and
/// matching the parameter template first would answer a thread modify shape for
/// a thread-run create.
fn best_match(
    candidates: &[CompiledOperation],
    matcher: impl Fn(&CompiledOperation) -> Option<Vec<(String, String)>>,
) -> Option<(MockOperation, Vec<(String, String)>)> {
    let mut best: Option<(MockOperation, Vec<(String, String)>)> = None;
    for candidate in candidates {
        let Some(params) = matcher(candidate) else {
            continue;
        };
        let better = best
            .as_ref()
            .is_none_or(|(_, best_params)| params.len() < best_params.len());
        if better {
            best = Some((candidate.operation.clone(), params));
        }
    }
    best
}

/// The path the gateway dials for an operation: the open-api path for the
/// OpenAI-compatible surface, the namespace-stripped path for provider-native
/// vendors.
fn stripped_vendor_path<'a>(path: &'a str, vendor: &str) -> &'a str {
    if vendor.eq_ignore_ascii_case("openai") {
        return path;
    }
    match path.strip_prefix('/').and_then(|rest| rest.split_once('/')) {
        Some((_, stripped)) => {
            // The leading slash is part of the contract path; rebuild it
            // without allocating by returning the slice that starts at the
            // second segment's slash.
            let offset = path.len() - stripped.len() - 1;
            &path[offset..]
        }
        None => path,
    }
}

/// Normalises a request path: exactly one leading slash, no trailing slash.
fn normalize_path(path: &str) -> String {
    let trimmed = path.trim();
    let without_query = trimmed
        .split_once('?')
        .map(|(path, _)| path)
        .unwrap_or(trimmed);
    let mut normalized = String::with_capacity(without_query.len() + 1);
    normalized.push('/');
    normalized.push_str(
        without_query
            .trim_matches('/')
            .split('/')
            .filter(|segment| !segment.is_empty())
            .collect::<Vec<_>>()
            .join("/")
            .as_str(),
    );
    normalized
}

/// Whether an operation's payload must be whole-response readable.
fn binary_payload(content_type: &str) -> &'static str {
    match content_type {
        "audio/mpeg" | "audio/mp3" | "audio/wav" => "SDKWORK-MOCK-VENDOR-AUDIO",
        "video/mp4" => "SDKWORK-MOCK-VENDOR-VIDEO",
        "application/sdp" => {
            "v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=SDKWork Mock Vendor\r\nt=0 0\r\n"
        }
        _ => "SDKWORK-MOCK-VENDOR-BINARY",
    }
}

/// Per-call state used while materialising a sample body.
pub(crate) struct MaterializeContext<'a> {
    pub(crate) asset_base_url: &'a str,
    pub(crate) supplier_code: &'a str,
    pub(crate) params: &'a [(String, String)],
    pub(crate) base_seed: u64,
    pub(crate) request_body: Option<&'a Value>,
}

impl<'a> MaterializeContext<'a> {
    fn new(
        options: &'a MockVendorOptions,
        request: &'a MockRequest<'a>,
        path: &'a str,
        method: &'a str,
        operation: &MockOperation,
        params: &'a [(String, String)],
    ) -> Self {
        let identity = format!(
            "{}:{}:{}:{}:{}:{}:{}",
            request.supplier_code,
            request.account_id,
            request.request_id,
            method,
            path,
            operation.operation_id,
            request
                .body
                .map(|body| body.to_string())
                .unwrap_or_default()
        );
        Self {
            asset_base_url: options.asset_base_url.as_str(),
            supplier_code: request.supplier_code,
            params,
            base_seed: fnv1a64(&identity),
            request_body: request.body,
        }
    }

    pub(crate) fn id_for(&self, field: &str) -> String {
        let field = sanitize_identifier(field);
        if let Some((_, value)) = self
            .params
            .iter()
            .find(|(name, _)| name.eq_ignore_ascii_case(field.as_str()))
        {
            return value.clone();
        }
        if field == "id" {
            if let Some((_, value)) = self
                .params
                .iter()
                .rev()
                .find(|(name, _)| name.ends_with("_id"))
            {
                return value.clone();
            }
        }
        format!(
            "mock_{}_{:016x}",
            field,
            fnv1a64(&format!("{}:{field}", self.base_seed))
        )
    }

    pub(crate) fn timestamp(&self) -> i64 {
        MOCK_EPOCH_SECONDS
    }

    pub(crate) fn echo(&self, field: &str) -> Option<Value> {
        if let Some(value) = self.request_param(field) {
            return Some(value);
        }
        if let Some(Value::Object(body)) = self.request_body {
            if let Some(value) = body.get(field) {
                if value.is_string() || value.is_number() || value.is_boolean() {
                    return Some(value.clone());
                }
            }
        }
        None
    }

    fn request_param(&self, field: &str) -> Option<Value> {
        self.params
            .iter()
            .find(|(name, _)| name.eq_ignore_ascii_case(field))
            .map(|(_, value)| Value::String(value.clone()))
    }

    fn asset_url(&self, kind: &str) -> String {
        format!(
            "{}/assets/{}/{}/{}",
            self.asset_base_url.trim_end_matches('/'),
            self.supplier_code.trim().to_ascii_lowercase(),
            kind,
            self.id_for("asset")
        )
    }
}

fn sanitize_identifier(value: &str) -> String {
    let sanitized: String = value
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() {
                character.to_ascii_lowercase()
            } else {
                '_'
            }
        })
        .collect();
    let trimmed = sanitized.trim_matches('_');
    if trimmed.is_empty() {
        "id".to_owned()
    } else {
        trimmed.to_owned()
    }
}

fn fnv1a64(value: &str) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in value.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

fn materialize_value(
    value: &mut Value,
    context: &MaterializeContext<'_>,
    key: Option<&str>,
    depth: usize,
) {
    if depth > MAX_MATERIALIZE_DEPTH {
        return;
    }
    match value {
        Value::String(text) => {
            if let Some(replacement) = materialize_string(text, context, key) {
                *value = replacement;
            }
        }
        Value::Array(items) => {
            for item in items {
                materialize_value(item, context, key, depth + 1);
            }
        }
        Value::Object(map) => {
            for (child_key, child) in map {
                materialize_value(child, context, Some(child_key), depth + 1);
            }
        }
        _ => {}
    }
}

fn materialize_string(
    text: &str,
    context: &MaterializeContext<'_>,
    key: Option<&str>,
) -> Option<Value> {
    if text == ID_MARKER {
        return Some(Value::String(context.id_for(key.unwrap_or("id"))));
    }
    if let Some(rest) = text.strip_prefix(ECHO_MARKER_PREFIX) {
        if let Some(field) = rest.strip_suffix('>') {
            return Some(context.echo(field).unwrap_or_else(|| default_echo(field)));
        }
    }
    if text.starts_with("mock-audio") && key == Some("url") {
        return Some(Value::String(context.asset_url("audio")));
    }
    None
}

fn default_echo(field: &str) -> Value {
    match field {
        "seconds" | "duration" => json!(5),
        "n" => json!(1),
        "seed" => json!(42),
        _ => Value::String(format!("mock-{field}")),
    }
}

fn echo_request_fields(value: &mut Value, request: &MockRequest<'_>, depth: usize) {
    if depth > 6 {
        return;
    }
    let Some(Value::Object(request_body)) = request.body else {
        return;
    };
    match value {
        Value::Object(map) => {
            for (key, child) in map.iter_mut() {
                if ECHO_FIELDS.contains(&key.as_str()) {
                    if let Some(echo) = request_body.get(key) {
                        if echo.is_string() || echo.is_number() || echo.is_boolean() {
                            *child = echo.clone();
                            continue;
                        }
                    }
                }
                echo_request_fields(child, request, depth + 1);
            }
        }
        Value::Array(items) => {
            for item in items {
                echo_request_fields(item, request, depth + 1);
            }
        }
        _ => {}
    }
}

fn inject_usage(
    body: &mut Value,
    operation: &MockOperation,
    request: &MockRequest<'_>,
    context: &MaterializeContext<'_>,
) {
    let Value::Object(map) = body else {
        return;
    };
    let post = request.method.trim().eq_ignore_ascii_case("post");
    if post {
        let google_usage = map.contains_key("usageMetadata")
            || operation.path.contains(":generateContent")
            || operation.path.contains(":streamGenerateContent")
            || operation.path.contains(":embedContent")
            || operation.path.contains(":batchEmbedContents");
        if google_usage {
            // Gemini reports tokens in `usageMetadata`. The schema sample also
            // carries an empty `usage` map, and streaming accumulators read
            // `usage` first: an empty one there silently drops the real metadata
            // and settles the stream to zero.
            let empty_usage =
                matches!(map.get("usage"), Some(Value::Object(usage)) if usage.is_empty());
            if empty_usage {
                map.remove("usage");
            }
            if let Some(Value::Object(metadata)) = map.get_mut("usageMetadata") {
                fill_google_usage(metadata);
            } else if token_metered_path(&operation.path) {
                let mut metadata = Map::new();
                fill_google_usage(&mut metadata);
                map.insert("usageMetadata".to_owned(), Value::Object(metadata));
            }
        } else {
            let has_usage = matches!(map.get("usage"), Some(Value::Object(_)));
            if has_usage {
                if let Some(Value::Object(usage)) = map.get_mut("usage") {
                    fill_openai_usage(usage);
                }
            } else if token_metered_path(&operation.path) {
                let mut usage = Map::new();
                fill_openai_usage(&mut usage);
                map.insert("usage".to_owned(), Value::Object(usage));
            }
        }
    }
    // Vendors that return a ready asset list should carry at least one URL so
    // downstream delivery code (and the console) has something to render.
    if let Some(Value::Array(items)) = map.get_mut("data") {
        for item in items.iter_mut() {
            if let Value::Object(item) = item {
                if !item.contains_key("url") && item.contains_key("b64_json") {
                    item.insert(
                        "b64_json".to_owned(),
                        Value::String("U0RLV09SSy1NT0NL".to_owned()),
                    );
                }
            }
        }
    }
    if let Some(url) = map.get_mut("url") {
        if url.is_string() {
            *url = Value::String(context.asset_url("asset"));
        }
    }
}

fn fill_openai_usage(usage: &mut Map<String, Value>) {
    if usage.contains_key("prompt_tokens") || usage.contains_key("total_tokens") {
        usage.insert("prompt_tokens".to_owned(), json!(32));
        usage.insert("completion_tokens".to_owned(), json!(16));
        usage.insert("total_tokens".to_owned(), json!(48));
    }
    if usage.contains_key("input_tokens") || usage.contains_key("output_tokens") {
        usage.insert("input_tokens".to_owned(), json!(32));
        usage.insert("output_tokens".to_owned(), json!(16));
    }
}

fn fill_google_usage(metadata: &mut Map<String, Value>) {
    metadata.insert("promptTokenCount".to_owned(), json!(32));
    metadata.insert("candidatesTokenCount".to_owned(), json!(16));
    metadata.insert("totalTokenCount".to_owned(), json!(48));
}

fn token_metered_path(path: &str) -> bool {
    path.ends_with("/chat/completions")
        || path.ends_with("/completions")
        || path.ends_with("/responses")
        || path.ends_with("/embeddings")
        || path.ends_with("/messages")
        || path.ends_with("/messages/count_tokens")
        || path.ends_with(":generateContent")
        || path.ends_with(":streamGenerateContent")
        || path.ends_with(":embedContent")
        || path.ends_with(":batchEmbedContents")
}
