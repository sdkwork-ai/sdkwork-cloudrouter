from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageDefaultBucket:
    """Admin storage default bucket schema exposed by Cloud Router."""
    bucket_id: str
    bucket_name: str
    id: str
    logical_scope: str
    provider_code: str
    provider_id: str
    provider_type: str
    reason: str
    region: str
    status: str
    updated_at: str
