from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class CreateUpstreamSupplierRechargeOrderRequest:
    """Create upstream supplier recharge order request schema exposed by Cloud Router."""
    amount: Optional[str] = None
    package_id: Optional[str] = None
    payment_method: Optional[str] = None
