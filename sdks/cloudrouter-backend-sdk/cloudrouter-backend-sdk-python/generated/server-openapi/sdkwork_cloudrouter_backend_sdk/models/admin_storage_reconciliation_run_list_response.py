from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_storage_reconciliation_run import AdminStorageReconciliationRun
    from .page_info import PageInfo


@dataclass
class AdminStorageReconciliationRunListResponse:
    """Admin storage reconciliation run list response schema exposed by Cloud Router."""
    items: List[AdminStorageReconciliationRun]
    page_info: PageInfo
