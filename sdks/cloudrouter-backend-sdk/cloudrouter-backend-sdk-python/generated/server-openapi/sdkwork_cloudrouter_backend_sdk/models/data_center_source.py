from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DataCenterSource:
    """Data center source schema exposed by Cloud Router."""
    health: str
    id: str
    kind: str
    last_tested_at: Optional[str]
    name: str
    table_count: str
