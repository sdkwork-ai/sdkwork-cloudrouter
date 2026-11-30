from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .payment_provider_inventory_list_response import PaymentProviderInventoryListResponse


@dataclass
class ProvidersListResult:
    """Providers list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
