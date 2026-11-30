from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageReconciliationRun:
    """Admin storage reconciliation run schema exposed by Cloud Router."""
    bucket_id: str
    bucket_name: str
    completed_at: str
    dry_run: bool
    id: str
    issue_count: str
    issues: str
    provider_code: str
    provider_id: str
    run_id: str
    run_type: str
    scope: str
    started_at: str
    status: str
