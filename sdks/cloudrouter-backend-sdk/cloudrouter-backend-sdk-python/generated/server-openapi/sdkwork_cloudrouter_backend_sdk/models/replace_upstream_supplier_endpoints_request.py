from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_endpoint_input import UpstreamSupplierEndpointInput


@dataclass
class ReplaceUpstreamSupplierEndpointsRequest:
    """Replace upstream supplier endpoints request schema exposed by Cloud Router."""
    items: List[UpstreamSupplierEndpointInput]
