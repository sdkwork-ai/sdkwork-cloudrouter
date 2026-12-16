from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_item_input import AiCollectionItemInput


@dataclass
class AiCollectionCreateRequest:
    """Ai collection create request schema exposed by Cloud Router."""
    collection_kind: str
    name: str
    category_id: Optional[str] = None
    collection_key: Optional[str] = None
    cover_ref: Optional[str] = None
    description: Optional[str] = None
    featured: Optional[bool] = None
    icon_ref: Optional[str] = None
    items: Optional[List[AiCollectionItemInput]] = None
    screenshot_refs: Optional[List[str]] = None
    sort_order: Optional[int] = None
    summary: Optional[str] = None
    tags: Optional[List[str]] = None
    visibility: Optional[str] = None
