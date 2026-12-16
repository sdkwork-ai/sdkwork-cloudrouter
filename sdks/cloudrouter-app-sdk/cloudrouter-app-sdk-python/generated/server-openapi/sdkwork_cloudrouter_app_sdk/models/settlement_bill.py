from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class SettlementBill:
    """Settlement bill schema exposed by Cloud Router."""
    end_date: str
    id: str
    period: str
    start_date: str
    status: str
    total_cost: str
    total_tokens: str
