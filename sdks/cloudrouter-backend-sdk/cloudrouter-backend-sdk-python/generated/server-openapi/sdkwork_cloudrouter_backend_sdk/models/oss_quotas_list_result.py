from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_quota_policy_list_response import AdminStorageQuotaPolicyListResponse


@dataclass
class OssQuotasListResult:
    """Oss quotas list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
