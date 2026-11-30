from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_reconciliation_run_list_response import AdminStorageReconciliationRunListResponse


@dataclass
class OssStorageReconciliationRunsListResult:
    """Oss storage reconciliation runs list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
