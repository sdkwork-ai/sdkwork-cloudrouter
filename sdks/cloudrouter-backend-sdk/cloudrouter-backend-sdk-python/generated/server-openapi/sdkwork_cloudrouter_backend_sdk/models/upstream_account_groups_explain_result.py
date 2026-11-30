from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_route_explanation_response import UpstreamAccountGroupRouteExplanationResponse


@dataclass
class UpstreamAccountGroupsExplainResult:
    """Upstream account groups explain result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
