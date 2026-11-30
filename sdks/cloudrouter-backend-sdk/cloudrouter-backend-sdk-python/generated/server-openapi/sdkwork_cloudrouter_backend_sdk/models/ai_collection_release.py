from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AiCollectionRelease:
    """Ai collection release schema exposed by Cloud Router."""
    created_at: str
    id: str
    item_count: str
    name: str
    notes: str
    published_at: str
    published_by: str
    release_no: int
    release_status: str
