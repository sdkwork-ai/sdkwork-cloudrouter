from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DataCenterExport:
    """Data center export schema exposed by Cloud Router."""
    dataset_name: str
    expires_at: Optional[str]
    id: str
    requested_by: str
    row_count: str
    status: str
