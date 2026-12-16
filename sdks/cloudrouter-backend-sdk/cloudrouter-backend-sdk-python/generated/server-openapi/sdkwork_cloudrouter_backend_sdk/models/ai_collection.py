from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_capability_counts import AiCollectionCapabilityCounts
    from .ai_collection_item import AiCollectionItem


@dataclass
class AiCollection:
    """Ai collection schema exposed by Cloud Router."""
    capability_counts: AiCollectionCapabilityCounts
    category_id: Optional[str]
    category_name: Optional[str]
    collection_key: str
    collection_kind: str
    cover_ref: str
    created_at: str
    created_by: str
    description: str
    featured: bool
    icon_ref: str
    id: str
    item_count: str
    items: List[AiCollectionItem]
    latest_release_no: Optional[int]
    name: str
    owner_user_id: str
    publish_status: str
    published_at: Optional[str]
    screenshot_refs: List[str]
    sort_order: int
    status: str
    summary: str
    tags: List[str]
    updated_at: str
    updated_by: str
    visibility: str
