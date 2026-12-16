from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class RuntimeInvocationItem:
    """Runtime invocation item schema exposed by Cloud Router."""
    agent_run_id: Optional[str]
    agent_run_step_id: Optional[str]
    agent_session_id: Optional[str]
    approval_policy: Optional[str]
    attempt_no: str
    chat_item_id: Optional[str]
    chat_turn_id: Optional[str]
    completed_at: Optional[str]
    conversation_id: Optional[str]
    created_at: str
    cwd: Optional[str]
    endpoint: Optional[str]
    error_code: Optional[str]
    error_message_masked: Optional[str]
    error_type: Optional[str]
    exit_code: Optional[str]
    finish_reason: Optional[str]
    id: str
    invocation_no: str
    invocation_type: str
    latency_ms: Optional[str]
    model: Optional[str]
    permission_mode: Optional[str]
    provider: Optional[str]
    provider_conversation_id: Optional[str]
    provider_response_id: Optional[str]
    provider_session_id: Optional[str]
    provider_step_id: Optional[str]
    runtime: str
    sandbox_policy: Optional[str]
    started_at: Optional[str]
    status: str
    streaming: bool
    tool_call_id: Optional[str]
    tool_name: Optional[str]
    trace_id: Optional[str]
    ttft_ms: Optional[str]
