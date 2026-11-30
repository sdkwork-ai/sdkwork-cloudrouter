from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_default_bucket_list_response import AdminStorageDefaultBucketListResponse


@dataclass
class DefaultBucketsListResult:
    """Default buckets list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
