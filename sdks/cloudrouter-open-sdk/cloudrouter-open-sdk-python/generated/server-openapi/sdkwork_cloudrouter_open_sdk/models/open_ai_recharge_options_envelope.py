from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .open_ai_recharge_options import OpenAiRechargeOptions


@dataclass
class OpenAiRechargeOptionsEnvelope:
    """OpenAI-compatible open ai recharge options envelope schema exposed by Cloud Router."""
    code: int
    data: OpenAiRechargeOptions
    trace_id: str
