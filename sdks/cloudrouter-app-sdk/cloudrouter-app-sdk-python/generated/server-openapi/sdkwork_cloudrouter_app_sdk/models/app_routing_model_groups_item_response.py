from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_groups import AppRoutingModelGroups


@dataclass
class AppRoutingModelGroupsItemResponse:
    """App routing model groups item response schema exposed by Cloud Router."""
    item: AppRoutingModelGroups
