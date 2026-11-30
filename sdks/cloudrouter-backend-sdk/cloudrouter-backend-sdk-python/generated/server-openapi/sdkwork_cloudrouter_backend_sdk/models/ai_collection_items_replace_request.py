from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection_item_input import AiCollectionItemInput


@dataclass
class AiCollectionItemsReplaceRequest:
    """Ai collection items replace request schema exposed by Cloud Router."""
    items: List[AiCollectionItemInput]
