from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionItem:
    """Ai collection item schema exposed by Cloud Router."""
    capability_icon_ref: str
    capability_key: str
    capability_name: str
    capability_type: str
    capability_version: str
    collection_id: str
    config: Dict[str, str]
    created_at: str
    enabled: bool
    id: str
    sort_order: int
    updated_at: str
