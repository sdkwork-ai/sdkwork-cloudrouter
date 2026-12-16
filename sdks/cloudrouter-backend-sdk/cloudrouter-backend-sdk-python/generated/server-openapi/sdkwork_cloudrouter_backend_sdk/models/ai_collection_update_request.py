from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionUpdateRequest:
    """Ai collection update request schema exposed by Cloud Router."""
    category_id: Optional[str] = None
    cover_ref: Optional[str] = None
    description: Optional[str] = None
    featured: Optional[bool] = None
    icon_ref: Optional[str] = None
    name: Optional[str] = None
    screenshot_refs: Optional[List[str]] = None
    sort_order: Optional[int] = None
    status: Optional[str] = None
    summary: Optional[str] = None
    tags: Optional[List[str]] = None
    visibility: Optional[str] = None
