from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageDefaultBucketUpdateRequest:
    """Admin storage default bucket update request schema exposed by Cloud Router."""
    bucket_id: str
    reason: str
