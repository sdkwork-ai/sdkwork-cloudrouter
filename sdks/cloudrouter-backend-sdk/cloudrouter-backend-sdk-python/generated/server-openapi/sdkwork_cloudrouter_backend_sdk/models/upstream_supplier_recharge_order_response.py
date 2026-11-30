from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_recharge_order import UpstreamRechargeOrder


@dataclass
class UpstreamSupplierRechargeOrderResponse:
    """Upstream supplier recharge order response schema exposed by Cloud Router."""
    item: UpstreamRechargeOrder
