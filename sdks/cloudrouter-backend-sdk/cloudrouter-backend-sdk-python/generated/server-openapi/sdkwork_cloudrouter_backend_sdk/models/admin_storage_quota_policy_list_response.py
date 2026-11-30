from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_quota_policy import AdminStorageQuotaPolicy
    from .page_info import PageInfo


@dataclass
class AdminStorageQuotaPolicyListResponse:
    """Admin storage quota policy list response schema exposed by Cloud Router."""
    items: List[AdminStorageQuotaPolicy]
    page_info: PageInfo
