from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_resource_price import UpstreamAccountGroupResourcePrice


@dataclass
class UpstreamAccountGroupResourcePriceCollection:
    """Upstream account group resource price collection schema exposed by Cloud Router."""
    id: str
    items: List[UpstreamAccountGroupResourcePrice]
