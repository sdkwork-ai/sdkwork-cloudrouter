from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_recharge_record import AdminRechargeRecord
    from .page_info import PageInfo


@dataclass
class AdminRechargeRecordPage:
    """AdminRechargeRecordPage contract."""
    items: List[AdminRechargeRecord]
    page_info: PageInfo
