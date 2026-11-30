from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionStatusUpdateRequest:
    """Ai collection status update request schema exposed by Cloud Router."""
    publish_status: str
    notes: Optional[str] = None
