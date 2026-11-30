from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageGarbageCollectionCreateRequest:
    """Admin storage garbage collection create request schema exposed by Cloud Router."""
    criteria: Optional[Dict[str, str]] = None
    dry_run: Optional[bool] = None
    dry_run_sample: Optional[str] = None
    job_type: Optional[str] = None
    retention_window: Optional[str] = None
    target: Optional[str] = None
