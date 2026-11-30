from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageReconciliationCreateRequest:
    """Admin storage reconciliation create request schema exposed by Cloud Router."""
    bucket_id: Optional[str] = None
    dry_run: Optional[bool] = None
    provider_id: Optional[str] = None
    reason: Optional[str] = None
    run_type: Optional[str] = None
