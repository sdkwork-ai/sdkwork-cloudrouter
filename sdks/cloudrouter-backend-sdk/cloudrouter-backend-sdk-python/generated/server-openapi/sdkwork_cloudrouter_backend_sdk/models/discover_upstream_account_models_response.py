from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DiscoverUpstreamAccountModelsResponse:
    """Discover upstream account models response schema exposed by Cloud Router."""
    account_id: Optional[str]
    auth_method_code: str
    base_url: str
    discovered_at: str
    latency_ms: str
    models: List[str]
    status_code: int
    supplier_code: str
    supplier_id: str
