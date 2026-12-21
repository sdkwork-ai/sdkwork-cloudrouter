from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OpenAiRechargeOrder:
    """OpenAI-compatible open ai recharge order schema exposed by Cloud Router."""
    amount: str
    cashier_url: str
    created_at: str
    currency_code: str
    expires_at: str
    next_action: str
    order_id: str
    order_no: str
    out_trade_no: str
    paid_at: Optional[str]
    points: int
    qr_code_payload: str
    status: str
