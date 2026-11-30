from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionCategoryCreateRequest:
    """Ai collection category create request schema exposed by Cloud Router."""
    category_code: str
    collection_kind: str
    name: str
    description: Optional[str] = None
    icon_ref: Optional[str] = None
    parent_id: Optional[str] = None
    sort_order: Optional[int] = None
    status: Optional[str] = None
