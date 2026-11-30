from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageQuotaCreateRequest:
    """Admin storage quota create request schema exposed by Cloud Router."""
    quota_limit_bytes: str
    scope_id: str
    scope_type: str
    enforcement: Optional[str] = None
    single_file_limit_bytes: Optional[str] = None
