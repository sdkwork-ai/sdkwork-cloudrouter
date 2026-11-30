from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_resource_price_collection import UpstreamAccountGroupResourcePriceCollection


@dataclass
class UpstreamAccountGroupResourcePriceCollectionResponse:
    """Upstream account group resource price collection response schema exposed by Cloud Router."""
    item: UpstreamAccountGroupResourcePriceCollection
