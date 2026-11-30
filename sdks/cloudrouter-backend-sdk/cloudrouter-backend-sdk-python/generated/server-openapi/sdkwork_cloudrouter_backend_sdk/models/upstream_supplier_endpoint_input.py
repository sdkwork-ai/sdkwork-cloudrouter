from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamSupplierEndpointInput:
    """Upstream supplier endpoint input schema exposed by Cloud Router."""
    base_url: str
    endpoint_code: str
    endpoint_name: str
    vendor_codes: List[str]
    environment: Optional[int] = None
    priority: Optional[int] = None
    protocol_code: Optional[str] = None
    region_code: Optional[str] = None
    routing_weight: Optional[int] = None
    status: Optional[int] = None
    timeout_ms: Optional[int] = None
