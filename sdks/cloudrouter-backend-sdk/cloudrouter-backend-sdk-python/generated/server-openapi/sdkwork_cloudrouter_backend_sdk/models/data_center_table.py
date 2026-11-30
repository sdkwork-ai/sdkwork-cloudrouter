from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DataCenterTable:
    """Data center table schema exposed by Cloud Router."""
    column_count: int
    id: str
    kind: str
    name: str
    owner: str
    row_count: str
    updated_at: str
