from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection import AiCollection
    from .page_info import PageInfo


@dataclass
class AiCollectionPage:
    """One page of capability collections. Every collection carries its ordered capability items so the admin editor never needs a second read to open a collection."""
    items: List[AiCollection]
    page_info: PageInfo
