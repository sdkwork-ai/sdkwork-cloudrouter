from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageUsage:
    """Admin storage usage schema exposed by Cloud Router."""
    file_count: str
    id: str
    reserved_bytes: str
    scope: str
    scope_id: str
    scope_type: str
    snapshot_at: str
    used_bytes: str
