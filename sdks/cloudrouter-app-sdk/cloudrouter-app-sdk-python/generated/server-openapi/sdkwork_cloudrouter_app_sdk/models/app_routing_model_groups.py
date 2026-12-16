from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_option import AppRoutingModelGroupOption


@dataclass
class AppRoutingModelGroups:
    """App routing model groups schema exposed by Cloud Router."""
    groups: List[AppRoutingModelGroupOption]
    model: str
