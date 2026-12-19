use serde_json::{json, Value};

use super::InvocationBody;

const ANTHROPIC_THINKING_PLACEHOLDER: &str = "tool call";
const ANTHROPIC_REDACTED_THINKING_PLACEHOLDER: &str = "[redacted thinking]";
const OPENAI_REASONING_PLACEHOLDER: &str = "tool call";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ReasoningWireFormat {
    AnthropicMessages,
    OpenAiChatCompletions,
}

/// Restores the reasoning history DeepSeek-compatible thinking endpoints require
/// for tool-enabled conversations.
///
/// Anthropic Messages and OpenAI Chat carry the same history in different fields
/// (`content[].thinking` and `reasoning_content`). Some SDK clients retain the
/// tool call but omit or redact the reasoning block, which makes the upstream
/// reject the next request with
/// `The content[].thinking in the thinking mode must be passed back to the API.`
/// (or the equivalent `reasoning_content` error).
///
/// This is deliberately scoped to known DeepSeek/MiMo upstreams. Other vendors
/// treat thinking blocks as signed or opaque and must not receive fabricated
/// unsigned blocks. Existing reasoning text is preserved; the placeholder is
/// used only when the client dropped it entirely.
pub(super) fn normalize_provider_reasoning_history(
    api_code: &str,
    supplier_code: &str,
    base_url: Option<&str>,
    provider_model: Option<&str>,
    body: InvocationBody,
) -> InvocationBody {
    let Some(wire) = reasoning_wire_format(api_code) else {
        return body;
    };
    if !upstream_requires_reasoning_replay(supplier_code, base_url, provider_model) {
        return body;
    }

    match body {
        InvocationBody::Json(mut value) => {
            normalize_body(&mut value, wire);
            InvocationBody::Json(value)
        }
        InvocationBody::Bytes(bytes) => {
            let Ok(mut value) = serde_json::from_slice::<Value>(&bytes) else {
                return InvocationBody::Bytes(bytes);
            };
            if normalize_body(&mut value, wire) {
                InvocationBody::Bytes(serde_json::to_vec(&value).unwrap_or(bytes))
            } else {
                InvocationBody::Bytes(bytes)
            }
        }
        InvocationBody::Empty => InvocationBody::Empty,
    }
}

fn reasoning_wire_format(api_code: &str) -> Option<ReasoningWireFormat> {
    if api_code == "openai.chat_completions" {
        return Some(ReasoningWireFormat::OpenAiChatCompletions);
    }
    if api_code == "anthropic.messages" || api_code.ends_with(".anthropic_messages") {
        return Some(ReasoningWireFormat::AnthropicMessages);
    }
    None
}

fn upstream_requires_reasoning_replay(
    supplier_code: &str,
    base_url: Option<&str>,
    provider_model: Option<&str>,
) -> bool {
    let host = base_url
        .and_then(|value| url::Url::parse(value).ok())
        .and_then(|url| url.host_str().map(str::to_owned))
        .unwrap_or_default();
    let matches_vendor = [
        supplier_code,
        host.as_str(),
        provider_model.unwrap_or_default(),
    ]
    .into_iter()
    .map(str::to_ascii_lowercase)
    .any(|identifier| identifier.contains("deepseek") || identifier.contains("mimo"));
    matches_vendor
}

fn normalize_body(body: &mut Value, wire: ReasoningWireFormat) -> bool {
    if reasoning_is_explicitly_disabled(body) {
        return false;
    }
    match wire {
        ReasoningWireFormat::AnthropicMessages => normalize_anthropic_tool_thinking_history(body),
        ReasoningWireFormat::OpenAiChatCompletions => normalize_openai_tool_reasoning_history(body),
    }
}

fn reasoning_is_explicitly_disabled(body: &Value) -> bool {
    body.pointer("/thinking/type").and_then(Value::as_str) == Some("disabled")
        || body.get("reasoning_effort").and_then(Value::as_str) == Some("none")
        || body
            .pointer("/output_config/effort")
            .and_then(Value::as_str)
            == Some("none")
        || body.pointer("/reasoning/effort").and_then(Value::as_str) == Some("none")
}

fn normalize_anthropic_tool_thinking_history(body: &mut Value) -> bool {
    let Some(messages) = body.get_mut("messages").and_then(Value::as_array_mut) else {
        return false;
    };

    let mut changed = false;
    for message in messages {
        if message.get("role").and_then(Value::as_str) != Some("assistant") {
            continue;
        }
        let Some(content) = message.get_mut("content").and_then(Value::as_array_mut) else {
            continue;
        };
        if !content
            .iter()
            .any(|block| block.get("type").and_then(Value::as_str) == Some("tool_use"))
        {
            continue;
        }

        let mut has_thinking = false;
        for block in content.iter_mut() {
            let Some(object) = block.as_object_mut() else {
                continue;
            };
            match object.get("type").and_then(Value::as_str) {
                Some("thinking") => {
                    let has_text = object
                        .get("thinking")
                        .and_then(Value::as_str)
                        .is_some_and(|text| !text.trim().is_empty());
                    if !has_text {
                        object.insert("thinking".to_owned(), json!(ANTHROPIC_THINKING_PLACEHOLDER));
                        changed = true;
                    }
                    // DeepSeek/MiMo's compatible endpoints require the plain
                    // text block, not Anthropic's signed opaque replay token.
                    if object.remove("signature").is_some() {
                        changed = true;
                    }
                    has_thinking = true;
                }
                Some("redacted_thinking") => {
                    *block = json!({
                        "type": "thinking",
                        "thinking": ANTHROPIC_REDACTED_THINKING_PLACEHOLDER,
                    });
                    has_thinking = true;
                    changed = true;
                }
                _ => {}
            }
        }

        if !has_thinking {
            content.insert(
                0,
                json!({
                    "type": "thinking",
                    "thinking": ANTHROPIC_THINKING_PLACEHOLDER,
                }),
            );
            changed = true;
        }
    }
    changed
}

fn normalize_openai_tool_reasoning_history(body: &mut Value) -> bool {
    let request_has_tools = body
        .get("tools")
        .and_then(Value::as_array)
        .is_some_and(|tools| !tools.is_empty());
    let Some(messages) = body.get_mut("messages").and_then(Value::as_array_mut) else {
        return false;
    };

    let mut changed = false;
    for message in messages {
        if message.get("role").and_then(Value::as_str) != Some("assistant") {
            continue;
        }
        let has_tool_calls = message
            .get("tool_calls")
            .and_then(Value::as_array)
            .is_some_and(|calls| !calls.is_empty())
            || message.get("function_call").is_some_and(Value::is_object);
        if !request_has_tools && !has_tool_calls {
            continue;
        }

        let Some(object) = message.as_object_mut() else {
            continue;
        };
        if matches!(object.get("reasoning_content"), Some(Value::String(_))) {
            // An empty string is still a passback: DeepSeek rejects a missing
            // field even when the model produced no visible text.
            continue;
        }
        let reasoning = object
            .get("reasoning")
            .and_then(Value::as_str)
            .filter(|text| !text.trim().is_empty())
            .unwrap_or(OPENAI_REASONING_PLACEHOLDER)
            .to_owned();
        object.insert("reasoning_content".to_owned(), Value::String(reasoning));
        changed = true;
    }
    changed
}

#[cfg(test)]
mod tests {
    use super::*;

    fn normalize_anthropic(body: &mut Value) -> bool {
        let result = normalize_provider_reasoning_history(
            "deepseek.anthropic_messages",
            "deepseek",
            Some("https://api.deepseek.com/anthropic"),
            Some("deepseek-flash"),
            InvocationBody::Json(body.clone()),
        );
        let InvocationBody::Json(normalized) = result else {
            panic!("expected JSON body");
        };
        let changed = *body != normalized;
        *body = normalized;
        changed
    }

    fn normalize_openai(body: &mut Value) -> bool {
        let result = normalize_provider_reasoning_history(
            "openai.chat_completions",
            "deepseek",
            Some("https://api.deepseek.com/v1"),
            Some("deepseek-flash"),
            InvocationBody::Json(body.clone()),
        );
        let InvocationBody::Json(normalized) = result else {
            panic!("expected JSON body");
        };
        let changed = *body != normalized;
        *body = normalized;
        changed
    }

    #[test]
    fn anthropic_tool_turn_without_thinking_gets_placeholder_at_front() {
        let mut body = json!({
            "messages": [{
                "role": "assistant",
                "content": [
                    {"type": "text", "text": "checking"},
                    {"type": "tool_use", "id": "toolu_1", "name": "read", "input": {}}
                ]
            }]
        });
        normalize_anthropic(&mut body);
        let content = body["messages"][0]["content"].as_array().unwrap();
        assert_eq!(content[0]["type"], "thinking");
        assert_eq!(content[0]["thinking"], ANTHROPIC_THINKING_PLACEHOLDER);
        assert_eq!(content[1]["type"], "text");
        assert_eq!(content[2]["type"], "tool_use");
    }

    #[test]
    fn anthropic_existing_thinking_is_kept_and_signature_is_removed() {
        let mut body = json!({
            "messages": [{
                "role": "assistant",
                "content": [
                    {"type": "thinking", "thinking": "need read", "signature": "sig"},
                    {"type": "tool_use", "id": "toolu_1", "name": "read", "input": {}}
                ]
            }]
        });
        normalize_anthropic(&mut body);
        let content = body["messages"][0]["content"].as_array().unwrap();
        assert_eq!(content.len(), 2);
        assert_eq!(content[0]["thinking"], "need read");
        assert!(content[0].get("signature").is_none());
    }

    #[test]
    fn anthropic_redacted_or_empty_thinking_gets_plain_placeholder() {
        let mut body = json!({
            "messages": [
                {
                    "role": "assistant",
                    "content": [
                        {"type": "redacted_thinking", "data": "opaque"},
                        {"type": "tool_use", "id": "toolu_1", "name": "read", "input": {}}
                    ]
                },
                {
                    "role": "assistant",
                    "content": [
                        {"type": "thinking", "thinking": "", "signature": "sig"},
                        {"type": "tool_use", "id": "toolu_2", "name": "read", "input": {}}
                    ]
                }
            ]
        });
        normalize_anthropic(&mut body);
        assert_eq!(
            body["messages"][0]["content"][0]["thinking"],
            ANTHROPIC_REDACTED_THINKING_PLACEHOLDER
        );
        assert!(body["messages"][0]["content"][0].get("data").is_none());
        assert_eq!(
            body["messages"][1]["content"][0]["thinking"],
            ANTHROPIC_THINKING_PLACEHOLDER
        );
        assert!(body["messages"][1]["content"][0].get("signature").is_none());
    }

    #[test]
    fn anthropic_non_tool_messages_are_untouched() {
        let original = json!({
            "messages": [
                {"role": "user", "content": "hello"},
                {
                    "role": "assistant",
                    "content": [{"type": "text", "text": "hi"}]
                }
            ]
        });
        let mut body = original.clone();
        normalize_anthropic(&mut body);
        assert_eq!(body, original);
    }

    #[test]
    fn openai_tool_call_message_without_reasoning_gets_placeholder() {
        let mut body = json!({
            "messages": [{
                "role": "assistant",
                "content": null,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {"name": "read", "arguments": "{}"}
                }]
            }]
        });
        normalize_openai(&mut body);
        assert_eq!(
            body["messages"][0]["reasoning_content"],
            OPENAI_REASONING_PLACEHOLDER
        );
        assert_eq!(body["messages"][0]["tool_calls"][0]["id"], "call_1");
    }

    #[test]
    fn openai_existing_empty_reasoning_is_not_overwritten() {
        let mut body = json!({
            "messages": [{
                "role": "assistant",
                "reasoning_content": "",
                "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "read", "arguments": "{}"}}]
            }]
        });
        normalize_openai(&mut body);
        assert_eq!(body["messages"][0]["reasoning_content"], "");
    }

    #[test]
    fn openai_reasoning_alias_is_used_when_reasoning_content_is_missing() {
        let mut body = json!({
            "messages": [{
                "role": "assistant",
                "reasoning": "need read",
                "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "read", "arguments": "{}"}}]
            }]
        });
        normalize_openai(&mut body);
        assert_eq!(body["messages"][0]["reasoning_content"], "need read");
        assert_eq!(body["messages"][0]["reasoning"], "need read");
    }

    #[test]
    fn openai_non_tool_messages_are_untouched() {
        let original = json!({
            "messages": [
                {"role": "user", "content": "hello"},
                {"role": "assistant", "content": "hi"}
            ]
        });
        let mut body = original.clone();
        normalize_openai(&mut body);
        assert_eq!(body, original);
    }

    #[test]
    fn openai_tool_enabled_conversation_repairs_every_assistant_turn() {
        let mut body = json!({
            "tools": [{"type": "function", "function": {"name": "read"}}],
            "messages": [
                {"role": "user", "content": "hello"},
                {"role": "assistant", "content": "hi"}
            ]
        });
        normalize_openai(&mut body);
        assert_eq!(
            body["messages"][1]["reasoning_content"],
            OPENAI_REASONING_PLACEHOLDER
        );
    }

    #[test]
    fn explicitly_disabled_thinking_is_not_rewritten() {
        let original = json!({
            "thinking": {"type": "disabled"},
            "tools": [{"type": "function", "function": {"name": "read"}}],
            "messages": [{
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_1", "name": "read", "input": {}}]
            }]
        });
        let InvocationBody::Json(body) = normalize_provider_reasoning_history(
            "deepseek.anthropic_messages",
            "deepseek",
            Some("https://api.deepseek.com/anthropic"),
            Some("deepseek-flash"),
            InvocationBody::Json(original.clone()),
        ) else {
            panic!("expected JSON body");
        };
        assert_eq!(body, original);
    }

    #[test]
    fn non_reasoning_vendor_is_not_modified() {
        let original = json!({
            "messages": [{
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_1", "name": "read", "input": {}}]
            }]
        });
        let InvocationBody::Json(body) = normalize_provider_reasoning_history(
            "anthropic.messages",
            "anthropic",
            Some("https://api.anthropic.com"),
            Some("claude-opus-4-5"),
            InvocationBody::Json(original.clone()),
        ) else {
            panic!("expected JSON body");
        };
        assert_eq!(body, original);
    }

    #[test]
    fn bytes_body_is_rewritten_and_retains_unrelated_fields() {
        let original = json!({
            "model": "alias",
            "stream": true,
            "custom": {"keep": 1},
            "messages": [{
                "role": "assistant",
                "content": [{"type": "tool_use", "id": "toolu_1", "name": "read", "input": {}}]
            }]
        });
        let InvocationBody::Bytes(bytes) = normalize_provider_reasoning_history(
            "deepseek.anthropic_messages",
            "deepseek",
            Some("https://api.deepseek.com/anthropic"),
            Some("deepseek-flash"),
            InvocationBody::Bytes(original.to_string().into_bytes()),
        ) else {
            panic!("expected bytes body");
        };
        let rewritten: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(rewritten["model"], "alias");
        assert_eq!(rewritten["custom"]["keep"], 1);
        assert_eq!(rewritten["messages"][0]["content"][0]["type"], "thinking");
    }
}
