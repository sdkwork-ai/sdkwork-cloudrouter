from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .payment_provider_inventory_item import PaymentProviderInventoryItem


@dataclass
class PaymentProviderInventoryListResponse:
    """Payment provider inventory list response schema exposed by Cloud Router."""
    items: List[PaymentProviderInventoryItem]
    page_info: PageInfo
