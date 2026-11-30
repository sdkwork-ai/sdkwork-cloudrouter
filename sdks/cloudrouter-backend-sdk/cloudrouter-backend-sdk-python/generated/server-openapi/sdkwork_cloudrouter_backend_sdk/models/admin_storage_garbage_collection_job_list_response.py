from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_garbage_collection_job import AdminStorageGarbageCollectionJob
    from .page_info import PageInfo


@dataclass
class AdminStorageGarbageCollectionJobListResponse:
    """Admin storage garbage collection job list response schema exposed by Cloud Router."""
    items: List[AdminStorageGarbageCollectionJob]
    page_info: PageInfo
