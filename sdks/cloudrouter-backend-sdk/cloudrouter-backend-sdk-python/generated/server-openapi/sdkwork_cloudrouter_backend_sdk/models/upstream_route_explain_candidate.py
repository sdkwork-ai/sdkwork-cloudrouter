from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamRouteExplainCandidate:
    """Upstream route explain candidate schema exposed by Cloud Router."""
    account_group_code: str
    account_group_id: str
    account_id: str
    api_code: str
    catalog_key: Optional[str]
    kind: str
    pricing_plan_code: str
    provider_model: Optional[str]
    region_code: str
    requested_model: Optional[str]
    supplier_code: str
    timeout_ms: Optional[str]
