from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_release import AiCollectionRelease
    from .page_info import PageInfo


@dataclass
class AiCollectionReleasePage:
    """One page of immutable publish releases for a collection, newest first."""
    items: List[AiCollectionRelease]
    page_info: PageInfo
