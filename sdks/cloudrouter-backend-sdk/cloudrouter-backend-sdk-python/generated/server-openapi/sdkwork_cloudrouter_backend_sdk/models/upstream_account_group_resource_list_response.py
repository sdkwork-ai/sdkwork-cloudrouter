from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_resource_entitlement import UpstreamResourceEntitlement


@dataclass
class UpstreamAccountGroupResourceListResponse:
    """Upstream account group resource list response schema exposed by Cloud Router."""
    items: List[UpstreamResourceEntitlement]
    page_info: PageInfo
