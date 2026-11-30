from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_account_group_resource_price import UpstreamAccountGroupResourcePrice


@dataclass
class UpstreamAccountGroupResourcePriceListResponse:
    """Upstream account group resource price list response schema exposed by Cloud Router."""
    items: List[UpstreamAccountGroupResourcePrice]
    page_info: PageInfo
