use serde_json::{json, Value};

/// A streaming body the mock engine produced.
///
/// `Sse` carries complete server-sent-event text (`data: …\n\n` frames).
/// `JsonArray` carries the chunked JSON array shape `:streamGenerateContent`
/// declares in the contract, which the gateway's usage accumulator reads as
/// `StreamingUsageFormat::JsonArray`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MockStreamBody {
    /// `text/event-stream` frames.
    Sse(String),
    /// Chunked `application/json` array text.
    JsonArray(String),
}

impl MockStreamBody {
    /// Media type the stream body must be delivered with.
    #[must_use]
    pub fn content_type(&self) -> &'static str {
        match self {
            Self::Sse(_) => "text/event-stream",
            Self::JsonArray(_) => "application/json",
        }
    }

    /// The rendered stream text.
    #[must_use]
    pub fn text(&self) -> &str {
        match self {
            Self::Sse(text) | Self::JsonArray(text) => text,
        }
    }
}

/// The mock engine's answer for one provider call.
#[derive(Debug, Clone)]
pub struct MockResponse {
    /// Whether the catalog matched the request.
    pub matched: bool,
    /// Operation id of the matched catalog entry.
    pub operation_id: Option<String>,
    /// HTTP status code to return.
    pub status_code: u16,
    /// Media type to return, when the response carries a body.
    pub content_type: Option<String>,
    /// JSON body for non-streaming responses.
    pub body: Option<Value>,
    /// Opaque byte body for binary operations.
    pub body_bytes: Option<Vec<u8>>,
    /// Streaming body for SSE / chunked-array operations.
    pub stream: Option<MockStreamBody>,
    /// Response headers the caller should preserve.
    pub headers: Vec<(String, String)>,
}

impl MockResponse {
    /// Builds the answer for a path the catalog does not publish.
    ///
    /// The gateway must never answer `200` for an unknown vendor call: a mock
    /// account that silently accepted everything would hide routing defects.
    #[must_use]
    pub fn unmatched(method: &str, path: &str) -> Self {
        let status_code = 404;
        Self {
            matched: false,
            operation_id: None,
            status_code,
            content_type: Some("application/json".to_owned()),
            body: Some(json!({
                "error": {
                    "type": "invalid_request_error",
                    "code": "mock_operation_not_found",
                    "message": format!(
                        "the mock vendor catalog does not publish {method} {path}; \
                         regenerate the catalog or check the requested path"
                    )
                }
            })),
            body_bytes: None,
            stream: None,
            headers: vec![
                ("x-mock-vendor".to_owned(), "unmatched".to_owned()),
                ("x-mock-request-method".to_owned(), method.to_owned()),
                ("x-mock-request-path".to_owned(), path.to_owned()),
            ],
        }
    }

    /// Looks up a response header value, case-insensitively.
    #[must_use]
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers
            .iter()
            .find(|(header, _)| header.eq_ignore_ascii_case(name))
            .map(|(_, value)| value.as_str())
    }

    /// Whether this answer carries a streaming body.
    #[must_use]
    pub fn is_streaming(&self) -> bool {
        self.stream.is_some()
    }
}
