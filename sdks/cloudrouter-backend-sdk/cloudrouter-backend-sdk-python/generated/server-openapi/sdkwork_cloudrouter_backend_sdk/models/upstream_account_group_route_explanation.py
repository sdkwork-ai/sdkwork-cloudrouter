from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_route_explain_candidate import UpstreamRouteExplainCandidate
    from .upstream_route_explain_issue import UpstreamRouteExplainIssue


@dataclass
class UpstreamAccountGroupRouteExplanation:
    """Upstream account group route explanation schema exposed by Cloud Router."""
    account_group_id: str
    api_code: str
    api_key_id: str
    billing_meter: str
    blocked_reasons: List[UpstreamRouteExplainIssue]
    candidate_count: int
    capability: str
    catalog_key: Optional[str]
    group_code: str
    id: str
    model: Optional[str]
    pricing_plan_code: str
    ready: bool
    resource_code: str
    selected_candidates: List[UpstreamRouteExplainCandidate]
    source: str
    warnings: List[UpstreamRouteExplainIssue]
