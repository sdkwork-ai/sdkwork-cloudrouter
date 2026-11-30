from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_usage import AdminStorageUsage
    from .page_info import PageInfo


@dataclass
class AdminStorageUsageListResponse:
    """Admin storage usage list response schema exposed by Cloud Router."""
    items: List[AdminStorageUsage]
    page_info: PageInfo
