from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamSupplierEndpoint:
    """Upstream supplier endpoint schema exposed by Cloud Router."""
    base_url: str
    endpoint_code: str
    endpoint_name: str
    environment: int
    health_status: int
    id: str
    priority: int
    protocol_code: Optional[str]
    region_code: Optional[str]
    routing_weight: int
    status: int
    timeout_ms: Optional[int]
    vendor_codes: List[str]
