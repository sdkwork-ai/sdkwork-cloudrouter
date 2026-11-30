from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRechargeRecord:
    """Admin recharge record schema exposed by Cloud Router."""
    amount: str
    id: str
    method: str
    status: str
    time: str
    trade_no: str
    usd_credited: str
    user: str
    user_id: str
