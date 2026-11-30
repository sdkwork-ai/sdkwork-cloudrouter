from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_default_bucket import AdminStorageDefaultBucket
    from .page_info import PageInfo


@dataclass
class AdminStorageDefaultBucketListResponse:
    """Admin storage default bucket list response schema exposed by Cloud Router."""
    items: List[AdminStorageDefaultBucket]
    page_info: PageInfo
