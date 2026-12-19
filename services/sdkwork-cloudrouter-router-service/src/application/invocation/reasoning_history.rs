use serde_json::{json, Value};

use super::InvocationBody;

const ANTHROPIC_THINKING_PLACEHOLDER: &str = "tool call";
const ANTHROPIC_REDACTED_THINKING_PLACEHOLDER: &str = "[redacted thinking]";
const OPENAI_REASONING_PLACEHOLDER: &str = "tool call";
const OPENAI_RESPONSES_REASONING_PLACEHOLDER: &str = " ";
const OPENAI_RESPONSES_PLACEHOLDER_ID_PREFIX: &str = "rs_ph_";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ReasoningWireFormat {
    AnthropicMessages,
    OpenAiChatCompletions,
    OpenAiResponses,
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
    if api_code == "openai.responses" {
        return Some(ReasoningWireFormat::OpenAiResponses);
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
        ReasoningWireFormat::OpenAiResponses => {
            let mut changed = reorder_openai_responses_tool_blocks(body);
            changed |= normalize_openai_responses_reasoning_history(body);
            changed
        }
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

fn normalize_openai_responses_reasoning_history(body: &mut Value) -> bool {
    let request_has_tools = body
        .get("tools")
        .and_then(Value::as_array)
        .is_some_and(|tools| !tools.is_empty());
    if !request_has_tools {
        return false;
    }
    let Some(input) = body.get_mut("input").and_then(Value::as_array_mut) else {
        return false;
    };

    let mut rewritten = Vec::with_capacity(input.len());
    let mut guarded = false;
    let mut changed = false;
    for (index, mut item) in input.drain(..).enumerate() {
        let item_type = responses_input_item_type(&item)
            .unwrap_or_default()
            .to_owned();
        match item_type.as_str() {
            "reasoning" => {
                if !responses_reasoning_has_plaintext(&item) {
                    if let Some(object) = item.as_object_mut() {
                        let text = responses_reasoning_summary_text(object)
                            .unwrap_or_else(|| OPENAI_RESPONSES_REASONING_PLACEHOLDER.to_owned());
                        object.insert(
                            "content".to_owned(),
                            json!([{"type": "reasoning_text", "text": text}]),
                        );
                        let _ = object.remove("summary");
                    }
                    changed = true;
                }
                guarded = true;
                rewritten.push(item);
            }
            "message" => {
                if item.get("role").and_then(Value::as_str) == Some("assistant") {
                    if guarded {
                        guarded = false;
                    } else {
                        rewritten.push(responses_reasoning_placeholder(&item, index));
                        changed = true;
                    }
                } else {
                    guarded = false;
                }
                rewritten.push(item);
            }
            _ => rewritten.push(item),
        }
    }
    *input = rewritten;
    changed
}

fn reorder_openai_responses_tool_blocks(body: &mut Value) -> bool {
    let Some(input) = body.get_mut("input").and_then(Value::as_array_mut) else {
        return false;
    };
    let mut rewritten = Vec::with_capacity(input.len());
    let mut index = 0;
    let mut changed = false;
    while index < input.len() {
        let item_type = responses_input_item_type(&input[index]).unwrap_or_default();
        if !responses_tool_call_type(item_type) {
            rewritten.push(input[index].clone());
            index += 1;
            continue;
        }
        let (block, inserts, next) = collect_openai_responses_tool_block(input, index);
        if !inserts.is_empty() {
            changed = true;
        }
        for position in inserts {
            rewritten.push(input[position].clone());
        }
        for position in &block {
            rewritten.push(input[*position].clone());
        }
        if next <= index {
            rewritten.push(input[index].clone());
            index += 1;
        } else {
            index = next;
        }
    }
    if changed {
        *input = rewritten;
    }
    changed
}

fn responses_tool_call_type(item_type: &str) -> bool {
    matches!(
        item_type,
        "function_call" | "custom_tool_call" | "tool_search_call"
    )
}

fn responses_tool_output_type(item_type: &str) -> bool {
    matches!(
        item_type,
        "function_call_output" | "custom_tool_call_output" | "tool_search_output"
    )
}

fn responses_item_call_id(item: &Value) -> &str {
    item.get("call_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .unwrap_or_default()
}

fn collect_openai_responses_tool_block(
    items: &[Value],
    start: usize,
) -> (Vec<usize>, Vec<usize>, usize) {
    let mut block = Vec::new();
    let mut inserts = Vec::new();
    let mut call_ids: Vec<String> = Vec::new();
    let mut pending: Vec<String> = Vec::new();
    let mut index = start;
    while index < items.len() {
        let item_type = responses_input_item_type(&items[index]).unwrap_or_default();
        let call_id = responses_item_call_id(&items[index]);
        if responses_tool_call_type(item_type) {
            if !call_id.is_empty() {
                call_ids.push(call_id.to_owned());
                pending.push(call_id.to_owned());
            }
            block.push(index);
            index += 1;
        } else if responses_tool_output_type(item_type) {
            if !call_ids.iter().any(|id| id == call_id) {
                return (block, inserts, index);
            }
            pending.retain(|id| id != call_id);
            block.push(index);
            index += 1;
            if pending.is_empty() {
                return (block, inserts, index);
            }
        } else if !pending.is_empty() {
            inserts.push(index);
            index += 1;
        } else {
            break;
        }
    }
    (block, inserts, index)
}

fn responses_input_item_type(item: &Value) -> Option<&str> {
    if let Some(item_type) = item
        .get("type")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        return Some(item_type);
    }
    item.get("role")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|_| "message")
}

fn responses_reasoning_has_plaintext(item: &Value) -> bool {
    item.get("content")
        .and_then(Value::as_array)
        .is_some_and(|parts| {
            parts.iter().any(|part| {
                part.get("type").and_then(Value::as_str) == Some("reasoning_text")
                    && part
                        .get("text")
                        .and_then(Value::as_str)
                        .is_some_and(|text| !text.is_empty())
            })
        })
}

fn responses_reasoning_summary_text(object: &serde_json::Map<String, Value>) -> Option<String> {
    let parts = object.get("summary").and_then(Value::as_array)?;
    let text = parts
        .iter()
        .filter(|part| part.get("type").and_then(Value::as_str) == Some("summary_text"))
        .filter_map(|part| part.get("text").and_then(Value::as_str))
        .filter(|text| !text.trim().is_empty())
        .collect::<Vec<_>>()
        .join("\n");
    (!text.is_empty()).then_some(text)
}

fn responses_reasoning_placeholder(message: &Value, index: usize) -> Value {
    let id = message
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|id| format!("{OPENAI_RESPONSES_PLACEHOLDER_ID_PREFIX}{id}"))
        .unwrap_or_else(|| format!("{OPENAI_RESPONSES_PLACEHOLDER_ID_PREFIX}{index}"));
    json!({
        "type": "reasoning",
        "id": id,
        "summary": [],
        "content": [{
            "type": "reasoning_text",
            "text": OPENAI_RESPONSES_REASONING_PLACEHOLDER,
        }],
    })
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

    fn normalize_responses(body: &mut Value) -> bool {
        let result = normalize_provider_reasoning_history(
            "openai.responses",
            "deepseek",
            Some("https://api.deepseek.com"),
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
    fn responses_tool_history_repairs_assistant_messages_and_preserves_ids() {
        let mut body = json!({
            "tools": [{"type": "function", "name": "shell", "parameters": {"type": "object"}}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "message", "id": "msg_1", "role": "assistant", "content": [{"type": "output_text", "text": ""}]},
                {"type": "function_call", "call_id": "c1", "name": "shell", "arguments": "{}"},
                {"type": "function_call_output", "call_id": "c1", "output": "ok"},
                {"role": "assistant", "content": "again"}
            ]
        });
        assert!(normalize_responses(&mut body));
        let input = body["input"].as_array().unwrap();
        assert_eq!(input.len(), 7);
        assert_eq!(input[1]["type"], "reasoning");
        assert_eq!(input[1]["id"], "rs_ph_msg_1");
        assert_eq!(input[1]["content"][0]["type"], "reasoning_text");
        assert_eq!(input[1]["content"][0]["text"], " ");
        assert_eq!(input[5]["type"], "reasoning");
        assert_eq!(input[5]["id"], "rs_ph_4");
        assert_eq!(input[6]["role"], "assistant");

        let once = body.clone();
        assert!(!normalize_responses(&mut body));
        assert_eq!(body, once, "reasoning history repair must be idempotent");
    }

    #[test]
    fn responses_existing_reasoning_text_is_preserved() {
        let original = json!({
            "tools": [{"type": "function", "name": "shell"}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "reasoning", "id": "rs_1", "summary": [], "content": [{"type": "reasoning_text", "text": "think"}]},
                {"type": "message", "id": "msg_1", "role": "assistant", "content": "done"}
            ]
        });
        let mut body = original.clone();
        assert!(!normalize_responses(&mut body));
        assert_eq!(body, original);
    }

    #[test]
    fn responses_summary_only_reasoning_is_promoted_to_plaintext() {
        let mut body = json!({
            "tools": [{"type": "function", "name": "shell"}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {
                    "type": "reasoning",
                    "id": "rs_s",
                    "summary": [{"type": "summary_text", "text": "real thinking"}],
                    "encrypted_content": "opaque"
                },
                {"type": "function_call", "call_id": "c1", "name": "shell", "arguments": "{}"},
                {"type": "function_call_output", "call_id": "c1", "output": "ok"}
            ]
        });
        assert!(normalize_responses(&mut body));
        let item = &body["input"][1];
        assert_eq!(item["content"][0]["type"], "reasoning_text");
        assert_eq!(item["content"][0]["text"], "real thinking");
        assert!(item.get("summary").is_none());
        assert_eq!(body["input"].as_array().unwrap().len(), 4);
    }

    #[test]
    fn responses_encrypted_only_reasoning_gets_placeholder_plaintext() {
        let mut body = json!({
            "tools": [{"type": "function", "name": "shell"}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "reasoning", "id": "rs_e", "summary": [], "encrypted_content": "opaque"},
                {"type": "function_call", "call_id": "c1", "name": "shell", "arguments": "{}"},
                {"type": "function_call_output", "call_id": "c1", "output": "ok"}
            ]
        });
        assert!(normalize_responses(&mut body));
        assert_eq!(
            body["input"][1]["content"][0]["text"],
            OPENAI_RESPONSES_REASONING_PLACEHOLDER
        );
        assert_eq!(body["input"].as_array().unwrap().len(), 4);
    }

    #[test]
    fn responses_without_tools_is_not_rewritten() {
        let original = json!({
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "message", "role": "assistant", "content": "hi"}
            ]
        });
        let mut body = original.clone();
        assert!(!normalize_responses(&mut body));
        assert_eq!(body, original);
    }

    #[test]
    fn responses_user_message_starts_a_new_reasoning_segment() {
        let mut body = json!({
            "tools": [{"type": "function", "name": "shell"}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "reasoning", "id": "rs_1", "content": [{"type": "reasoning_text", "text": "think"}]},
                {"type": "message", "id": "msg_1", "role": "assistant", "content": "hi"},
                {"type": "message", "role": "user", "content": "again"},
                {"type": "message", "id": "msg_2", "role": "assistant", "content": "second"}
            ]
        });
        assert!(normalize_responses(&mut body));
        let input = body["input"].as_array().unwrap();
        assert_eq!(input.len(), 6);
        assert_eq!(input[4]["type"], "reasoning");
        assert_eq!(input[4]["id"], "rs_ph_msg_2");
        assert_eq!(input[5]["role"], "assistant");
    }

    #[test]
    fn responses_interleaved_parallel_tool_calls_are_reordered_before_reasoning_replay() {
        let mut body = json!({
            "tools": [{"type": "function", "name": "shell"}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "function_call", "call_id": "call-a", "name": "shell", "arguments": "{}"},
                {"type": "message", "id": "msg_1", "role": "assistant", "content": "first"},
                {"type": "function_call", "call_id": "call-b", "name": "shell", "arguments": "{}"},
                {"type": "function_call_output", "call_id": "call-a", "output": "ok"},
                {"type": "function_call_output", "call_id": "call-b", "output": "ok"}
            ]
        });
        assert!(normalize_responses(&mut body));
        let input = body["input"].as_array().unwrap();
        assert_eq!(input.len(), 7);
        assert_eq!(input[0]["role"], "user");
        assert_eq!(input[1]["type"], "reasoning");
        assert_eq!(input[1]["id"], "rs_ph_msg_1");
        assert_eq!(input[2]["role"], "assistant");
        assert_eq!(input[3]["call_id"], "call-a");
        assert_eq!(input[4]["call_id"], "call-b");
        assert_eq!(input[5]["call_id"], "call-a");
        assert_eq!(input[6]["call_id"], "call-b");
    }

    #[test]
    fn responses_contiguous_parallel_tool_calls_are_not_reordered() {
        let original = json!({
            "tools": [{"type": "function", "name": "shell"}],
            "input": [
                {"type": "message", "role": "user", "content": "go"},
                {"type": "function_call", "call_id": "call-a", "name": "shell", "arguments": "{}"},
                {"type": "function_call", "call_id": "call-b", "name": "shell", "arguments": "{}"},
                {"type": "function_call_output", "call_id": "call-a", "output": "ok"},
                {"type": "function_call_output", "call_id": "call-b", "output": "ok"}
            ]
        });
        let mut body = original.clone();
        assert!(!normalize_responses(&mut body));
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
