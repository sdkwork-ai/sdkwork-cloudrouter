use serde_json::Value;

/// A transport-neutral provider call the mock engine answers.
///
/// The caller (the gateway dispatcher, the asynchronous task poller, or a unit
/// test) fills the fields it has. Empty values mean "the caller did not send
/// one", which is different from an explicit JSON `null` body.
#[derive(Debug, Clone)]
pub struct MockRequest<'a> {
    /// Upper- or lower-case HTTP method; the engine upper-cases it.
    pub method: &'a str,
    /// Request path without the query string.
    pub path: &'a str,
    /// Raw query string without the leading `?`.
    pub query: Option<&'a str>,
    /// Parsed JSON request body, when the caller had one.
    pub body: Option<&'a Value>,
    /// Raw request body bytes, used only to report the payload size.
    pub body_bytes: Option<&'a [u8]>,
    /// Upstream supplier code (`openai`, `kling`, …).
    pub supplier_code: &'a str,
    /// Upstream account id; scopes generated identifiers.
    pub account_id: i64,
    /// Gateway request id, echoed into mock identifiers.
    pub request_id: &'a str,
    /// Whether the caller asked for a streaming response.
    pub stream: bool,
    /// Raw `Accept` header value, used to honour implicit SSE requests.
    pub accept: Option<&'a str>,
}

impl<'a> MockRequest<'a> {
    /// A minimal request with no query, body, or streaming intent.
    #[must_use]
    pub fn new(method: &'a str, path: &'a str) -> Self {
        Self {
            method,
            path,
            query: None,
            body: None,
            body_bytes: None,
            supplier_code: "",
            account_id: 0,
            request_id: "",
            stream: false,
            accept: None,
        }
    }

    /// Attaches a parsed JSON request body.
    #[must_use]
    pub fn with_body(mut self, body: &'a Value) -> Self {
        self.body = Some(body);
        self
    }

    /// Attaches an optional parsed JSON request body.
    #[must_use]
    pub fn with_body_opt(mut self, body: Option<&'a Value>) -> Self {
        self.body = body;
        self
    }

    /// Attaches raw request body bytes.
    #[must_use]
    pub fn with_body_bytes(mut self, body_bytes: Option<&'a [u8]>) -> Self {
        self.body_bytes = body_bytes;
        self
    }

    /// Attaches the upstream account identity that scopes generated ids.
    #[must_use]
    pub fn with_account(mut self, supplier_code: &'a str, account_id: i64) -> Self {
        self.supplier_code = supplier_code;
        self.account_id = account_id;
        self
    }

    /// Marks the request as streaming.
    #[must_use]
    pub fn with_stream(mut self, stream: bool) -> Self {
        self.stream = stream;
        self
    }

    /// Attaches the gateway request id.
    #[must_use]
    pub fn with_request_id(mut self, request_id: &'a str) -> Self {
        self.request_id = request_id;
        self
    }

    /// Attaches the raw query string.
    #[must_use]
    pub fn with_query(mut self, query: Option<&'a str>) -> Self {
        self.query = query;
        self
    }

    /// Attaches the raw `Accept` header.
    #[must_use]
    pub fn with_accept(mut self, accept: Option<&'a str>) -> Self {
        self.accept = accept;
        self
    }

    /// Whether the caller implicitly requested an event stream through `Accept`.
    #[must_use]
    pub(crate) fn accepts_event_stream(&self) -> bool {
        self.accept
            .map(|value| {
                value.split(',').any(|part| {
                    part.trim()
                        .to_ascii_lowercase()
                        .starts_with("text/event-stream")
                })
            })
            .unwrap_or(false)
    }
}
