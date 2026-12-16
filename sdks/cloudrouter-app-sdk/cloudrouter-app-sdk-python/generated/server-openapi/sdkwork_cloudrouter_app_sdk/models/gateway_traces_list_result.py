from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .gateway_traces_page import GatewayTracesPage


@dataclass
class GatewayTracesListResult:
    """Gateway traces list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
