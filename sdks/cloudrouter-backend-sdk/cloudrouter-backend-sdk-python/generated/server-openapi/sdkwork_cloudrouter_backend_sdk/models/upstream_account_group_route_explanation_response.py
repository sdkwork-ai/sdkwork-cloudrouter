from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_route_explanation import UpstreamAccountGroupRouteExplanation


@dataclass
class UpstreamAccountGroupRouteExplanationResponse:
    """Upstream account group route explanation response schema exposed by Cloud Router."""
    item: UpstreamAccountGroupRouteExplanation
