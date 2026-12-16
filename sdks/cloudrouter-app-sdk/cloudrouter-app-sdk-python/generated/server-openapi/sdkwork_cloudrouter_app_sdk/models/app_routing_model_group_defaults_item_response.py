from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_defaults import AppRoutingModelGroupDefaults


@dataclass
class AppRoutingModelGroupDefaultsItemResponse:
    """App routing model group defaults item response schema exposed by Cloud Router."""
    item: AppRoutingModelGroupDefaults
