from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_usage_list_response import AdminStorageUsageListResponse


@dataclass
class OssUsageListResult:
    """Oss usage list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
