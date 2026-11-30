from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DataCenterAudit:
    """Data center audit schema exposed by Cloud Router."""
    action: str
    actor: str
    at: str
    id: str
    object: str
    result: str
    row_count: str
