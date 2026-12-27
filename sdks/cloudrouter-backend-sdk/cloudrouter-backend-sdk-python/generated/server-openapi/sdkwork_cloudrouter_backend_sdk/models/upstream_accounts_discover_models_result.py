from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .discover_upstream_account_models_response import DiscoverUpstreamAccountModelsResponse


@dataclass
class UpstreamAccountsDiscoverModelsResult:
    """Upstream accounts discover models result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
