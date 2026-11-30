from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_category import AiCollectionCategory


@dataclass
class AiCollectionCategoryItemResponse:
    """Ai collection category item response schema exposed by Cloud Router."""
    item: AiCollectionCategory
