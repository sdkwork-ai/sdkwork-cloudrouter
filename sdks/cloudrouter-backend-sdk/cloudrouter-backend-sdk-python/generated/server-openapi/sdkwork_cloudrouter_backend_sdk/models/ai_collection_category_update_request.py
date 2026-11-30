from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionCategoryUpdateRequest:
    """Ai collection category update request schema exposed by Cloud Router."""
    description: Optional[str] = None
    icon_ref: Optional[str] = None
    name: Optional[str] = None
    parent_id: Optional[str] = None
    sort_order: Optional[int] = None
    status: Optional[str] = None
