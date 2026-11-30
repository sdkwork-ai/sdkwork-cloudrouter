from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_resource_entitlement import UpstreamResourceEntitlement


@dataclass
class UpstreamAccountGroupResourceCollection:
    """Upstream account group resource collection schema exposed by Cloud Router."""
    id: str
    items: List[UpstreamResourceEntitlement]
