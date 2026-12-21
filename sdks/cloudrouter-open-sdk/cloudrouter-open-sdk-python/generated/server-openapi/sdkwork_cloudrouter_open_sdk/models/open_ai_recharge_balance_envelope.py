from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .open_ai_recharge_balance import OpenAiRechargeBalance


@dataclass
class OpenAiRechargeBalanceEnvelope:
    """OpenAI-compatible open ai recharge balance envelope schema exposed by Cloud Router."""
    code: int
    data: OpenAiRechargeBalance
    trace_id: str
