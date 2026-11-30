from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_garbage_collection_job_list_response import AdminStorageGarbageCollectionJobListResponse


@dataclass
class GcJobsListResult:
    """Gc jobs list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
