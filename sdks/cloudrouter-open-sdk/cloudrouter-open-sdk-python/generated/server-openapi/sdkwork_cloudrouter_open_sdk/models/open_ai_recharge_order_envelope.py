from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .open_ai_recharge_order import OpenAiRechargeOrder


@dataclass
class OpenAiRechargeOrderEnvelope:
    """OpenAI-compatible open ai recharge order envelope schema exposed by Cloud Router."""
    code: int
    data: OpenAiRechargeOrder
    trace_id: str
