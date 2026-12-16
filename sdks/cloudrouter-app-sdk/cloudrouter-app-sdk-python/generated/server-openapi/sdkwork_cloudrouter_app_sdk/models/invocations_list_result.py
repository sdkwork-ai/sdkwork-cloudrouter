from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .runtime_invocation_list_response import RuntimeInvocationListResponse


@dataclass
class InvocationsListResult:
    """Invocations list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
