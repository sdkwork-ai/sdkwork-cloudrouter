from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_item_response import AiCollectionItemResponse


@dataclass
class CollectionsStatusUpdateResult:
    """Collections status update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
