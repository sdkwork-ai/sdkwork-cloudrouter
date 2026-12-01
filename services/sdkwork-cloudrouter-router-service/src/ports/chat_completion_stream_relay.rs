use std::future::Future;
use std::pin::Pin;

use axum::body::Body;
use axum::http::HeaderMap;
use serde_json::{Map, Value};

use crate::domain::{DomainError, DomainResult};
use crate::ports::ChatCompletionRelayRequest;

pub(crate) fn require_stream_usage(mut request_body: Value) -> DomainResult<Value> {
    let object = request_body
        .as_object_mut()
        .ok_or_else(|| DomainError::new("chat stream request body must be a JSON object"))?;
    let stream_options = object
        .entry("stream_options".to_owned())
        .or_insert_with(|| Value::Object(Map::new()));
    let stream_options = stream_options.as_object_mut().ok_or_else(|| {
        DomainError::new("chat stream request stream_options must be a JSON object")
    })?;
    stream_options.insert("include_usage".to_owned(), Value::Bool(true));
    Ok(request_body)
}

pub type ChatCompletionStreamRelayFuture<'a> =
    Pin<Box<dyn Future<Output = DomainResult<ChatCompletionStreamRelayResponse>> + Send + 'a>>;

pub trait ChatCompletionStreamRelay {
    fn create_chat_completion_stream<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> ChatCompletionStreamRelayFuture<'a>;
}

pub struct ChatCompletionStreamRelayResponse {
    pub status_code: u16,
    pub content_type: Option<String>,
    pub headers: HeaderMap,
    pub body: Body,
    /// The upstream error payload captured before the body became a stream.
    ///
    /// A non-2xx provider answer is a small JSON document, not an event
    /// stream: it carries the vendor's own `error.message` — the only place
    /// that names the offending request field. Once the body has been handed
    /// over as `Body` it can no longer be read here, so the relay captures the
    /// bytes first and leaves the stream in its original position.
    pub error_body_bytes: Option<Vec<u8>>,
}

impl ChatCompletionStreamRelayResponse {
    pub fn new(status_code: u16, content_type: Option<String>, body: Body) -> Self {
        Self {
            status_code,
            content_type,
            headers: HeaderMap::new(),
            body,
            error_body_bytes: None,
        }
    }

    pub fn with_headers(mut self, headers: HeaderMap) -> Self {
        self.headers = headers;
        self
    }

    /// Attaches the captured non-2xx provider payload so the caller can report
    /// the vendor's own rejection reason instead of a bare status code.
    pub fn with_error_body_bytes(mut self, bytes: Option<Vec<u8>>) -> Self {
        self.error_body_bytes = bytes;
        self
    }
}

impl std::fmt::Debug for ChatCompletionStreamRelayResponse {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("ChatCompletionStreamRelayResponse")
            .field("status_code", &self.status_code)
            .field("content_type", &self.content_type)
            .field("headers", &self.headers)
            .field("body", &"[stream]")
            .field(
                "error_body_bytes",
                &self.error_body_bytes.as_ref().map(Vec::len),
            )
            .finish()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A streamed call keeps the vendor's rejection payload so the caller can
    /// report why the request was refused.
    ///
    /// Regression: every refusal on the streaming face surfaced as
    /// `400 provider_http_400` with an empty request-log reason, because the
    /// relay discarded the JSON error body along with the unused stream.
    #[test]
    fn error_body_bytes_survive_on_a_rejected_stream() {
        let payload =
            br#"{"error":{"message":"Invalid request body","type":"invalid_request_error"}}"#;
        let response = ChatCompletionStreamRelayResponse::new(
            400,
            Some("application/json".to_owned()),
            Body::empty(),
        )
        .with_error_body_bytes(Some(payload.to_vec()));

        assert_eq!(response.status_code, 400);
        assert_eq!(
            response.error_body_bytes.as_deref(),
            Some(payload.as_slice()),
            "the vendor rejection payload must be retained for diagnostics"
        );
    }

    /// A successful stream carries no captured payload: its body is still the
    /// live event stream and must never be pre-read.
    #[test]
    fn a_successful_stream_captures_no_error_body() {
        let response = ChatCompletionStreamRelayResponse::new(
            200,
            Some("text/event-stream".to_owned()),
            Body::empty(),
        );

        assert!(response.error_body_bytes.is_none());
    }
}
