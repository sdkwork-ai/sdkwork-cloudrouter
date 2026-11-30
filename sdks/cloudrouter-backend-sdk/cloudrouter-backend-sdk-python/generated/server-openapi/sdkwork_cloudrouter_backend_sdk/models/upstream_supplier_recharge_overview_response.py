from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_recharge_overview import UpstreamSupplierRechargeOverview


@dataclass
class UpstreamSupplierRechargeOverviewResponse:
    """Upstream supplier recharge overview response schema exposed by Cloud Router."""
    item: UpstreamSupplierRechargeOverview
