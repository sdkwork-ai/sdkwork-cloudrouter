from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ExplainUpstreamAccountGroupRouteRequest:
    """Explain upstream account group route request schema exposed by Cloud Router."""
    api_key_id: str
    resource_code: str
    api_code: Optional[str] = None
    billing_meter: Optional[str] = None
    capability: Optional[str] = None
    catalog_key: Optional[str] = None
    model: Optional[str] = None
    route_key: Optional[str] = None
