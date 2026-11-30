from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionCategory:
    """Ai collection category schema exposed by Cloud Router."""
    category_code: str
    collection_count: str
    collection_kind: str
    created_at: str
    description: str
    icon_ref: str
    id: str
    is_system: bool
    name: str
    parent_id: Optional[str]
    sort_order: int
    status: str
    updated_at: str
