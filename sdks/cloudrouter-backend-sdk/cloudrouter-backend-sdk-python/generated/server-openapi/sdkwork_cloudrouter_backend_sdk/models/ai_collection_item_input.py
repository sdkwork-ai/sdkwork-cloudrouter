from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionItemInput:
    """Ai collection item input schema exposed by Cloud Router."""
    capability_key: str
    capability_type: str
    capability_icon_ref: Optional[str] = None
    capability_name: Optional[str] = None
    capability_version: Optional[str] = None
    config: Optional[Dict[str, str]] = None
    enabled: Optional[bool] = None
    sort_order: Optional[int] = None
