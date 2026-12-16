from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .runtime_artifact_list_response import RuntimeArtifactListResponse


@dataclass
class InvocationsArtifactsListResult:
    """Invocations artifacts list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
