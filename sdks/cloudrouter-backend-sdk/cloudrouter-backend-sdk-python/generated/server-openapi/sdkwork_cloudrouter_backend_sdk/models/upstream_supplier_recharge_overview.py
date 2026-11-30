from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_recharge_balance import UpstreamRechargeBalance
    from .upstream_recharge_option import UpstreamRechargeOption


@dataclass
class UpstreamSupplierRechargeOverview:
    """Upstream supplier recharge overview schema exposed by Cloud Router."""
    account_code: Optional[str]
    account_id: Optional[str]
    agreement: str
    balance: UpstreamRechargeBalance
    currency_code: str
    custom_amount_supported: bool
    id: str
    max_amount: Optional[str]
    min_amount: Optional[str]
    options: List[UpstreamRechargeOption]
    points_unit: str
    refreshed_at: str
    supplier_id: str
    supplier_name: str
    supplier_type: str
