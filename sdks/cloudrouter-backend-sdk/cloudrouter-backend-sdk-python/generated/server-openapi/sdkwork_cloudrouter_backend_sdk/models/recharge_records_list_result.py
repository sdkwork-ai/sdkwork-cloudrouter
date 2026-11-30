from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_recharge_record_page import AdminRechargeRecordPage


@dataclass
class RechargeRecordsListResult:
    """Recharge records list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
