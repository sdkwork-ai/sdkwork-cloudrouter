from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingModelGroupOption:
    """App routing model group option schema exposed by Cloud Router."""
    group_code: str
    group_id: str
    group_name: str
    is_default: bool
    selected: bool
