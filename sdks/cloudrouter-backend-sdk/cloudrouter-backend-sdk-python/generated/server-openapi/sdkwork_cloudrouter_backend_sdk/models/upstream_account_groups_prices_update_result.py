from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_resource_price_collection_response import UpstreamAccountGroupResourcePriceCollectionResponse


@dataclass
class UpstreamAccountGroupsPricesUpdateResult:
    """Upstream account groups prices update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
