from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_category import AiCollectionCategory
    from .page_info import PageInfo


@dataclass
class AiCollectionCategoryPage:
    """One page of collection categories, each carrying the number of collections filed under it."""
    items: List[AiCollectionCategory]
    page_info: PageInfo
