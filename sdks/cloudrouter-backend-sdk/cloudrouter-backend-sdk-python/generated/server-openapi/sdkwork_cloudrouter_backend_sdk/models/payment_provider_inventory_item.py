from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class PaymentProviderInventoryItem:
    """Payment provider inventory item schema exposed by Cloud Router."""
    capabilities: List[str]
    display_name: str
    id: str
    provider_code: str
    provider_type: str
    sort_order: int
    status: str
    supported_countries: List[str]
    supported_currencies: List[str]
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
