from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_release_page import AiCollectionReleasePage


@dataclass
class CollectionsReleasesListResult:
    """Collections releases list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
