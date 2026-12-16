from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .runtime_invocation_response import RuntimeInvocationResponse


@dataclass
class InvocationsCompletionsCreateResult:
    """Invocations completions create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
