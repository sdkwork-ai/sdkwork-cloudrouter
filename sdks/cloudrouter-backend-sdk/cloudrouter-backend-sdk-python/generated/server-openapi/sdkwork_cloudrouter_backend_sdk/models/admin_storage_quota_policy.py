from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminStorageQuotaPolicy:
    """Admin storage quota policy schema exposed by Cloud Router."""
    created_at: str
    enforcement: str
    id: str
    quota_limit_bytes: str
    scope_id: str
    scope_type: str
    single_file_limit_bytes: str
    status: str
    updated_at: str
    used_bytes: str
