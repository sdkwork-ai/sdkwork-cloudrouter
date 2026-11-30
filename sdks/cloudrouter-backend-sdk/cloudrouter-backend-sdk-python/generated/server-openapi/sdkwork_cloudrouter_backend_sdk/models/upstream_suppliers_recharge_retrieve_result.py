from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_recharge_overview_response import UpstreamSupplierRechargeOverviewResponse


@dataclass
class UpstreamSuppliersRechargeRetrieveResult:
    """Upstream suppliers recharge retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
