from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_category_page import AiCollectionCategoryPage


@dataclass
class CollectionCategoriesDefaultsCreateResult:
    """Collection categories defaults create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
