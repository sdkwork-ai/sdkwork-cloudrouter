from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class CacheOperationOutcome:
    """CacheOperationOutcome contract."""
    cache_key: str
    deleted_entries: str
    instance_name: str
    namespace: str
    operation: str
    refreshed_entries: str
    status: str
