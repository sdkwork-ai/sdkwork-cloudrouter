from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .ai_collection import AiCollection


@dataclass
class AiCollectionItemResponse:
    """Ai collection item response schema exposed by Cloud Router."""
    item: AiCollection
