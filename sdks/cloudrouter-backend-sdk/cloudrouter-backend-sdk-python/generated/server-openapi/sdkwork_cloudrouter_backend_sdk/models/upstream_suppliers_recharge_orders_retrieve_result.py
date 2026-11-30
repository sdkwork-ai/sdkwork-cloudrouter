from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_recharge_order_item_response import UpstreamSupplierRechargeOrderItemResponse


@dataclass
class UpstreamSuppliersRechargeOrdersRetrieveResult:
    """Upstream suppliers recharge orders retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
