from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageGarbageCollectionJob:
    """Admin storage garbage collection job schema exposed by Cloud Router."""
    candidate_count: str
    completed_at: str
    created_at: str
    dry_run: bool
    id: str
    job_id: str
    job_type: str
    retention: str
    status: str
    target: str
