from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .gateway_trace import GatewayTrace
    from .page_info import PageInfo


@dataclass
class GatewayTracesPage:
    """Gateway traces page schema exposed by Cloud Router."""
    items: List[GatewayTrace]
    page_info: PageInfo
