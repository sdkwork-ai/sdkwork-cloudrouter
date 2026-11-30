from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_resource_price_input import UpstreamAccountGroupResourcePriceInput


@dataclass
class ReplaceUpstreamAccountGroupResourcePricesRequest:
    """Replace upstream account group resource prices request schema exposed by Cloud Router."""
    items: List[UpstreamAccountGroupResourcePriceInput]
