from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_recharge_order_response import UpstreamSupplierRechargeOrderResponse


@dataclass
class UpstreamSuppliersRechargeOrdersCreateResult:
    """Upstream suppliers recharge orders create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
