from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_default import AppRoutingModelGroupDefault


@dataclass
class AppRoutingModelGroupDefaults:
    """App routing model group defaults schema exposed by Cloud Router."""
    defaults: List[AppRoutingModelGroupDefault]
