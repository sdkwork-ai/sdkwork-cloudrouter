from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountCredential:
    """Upstream account credential schema exposed by Cloud Router."""
    auth_method_code: str
    credential_name: str
    credential_version: str
    expires_at: Optional[str]
    id: str
    is_active: bool
    last_rotated_at: Optional[str]
    last_used_at: Optional[str]
    last_verified_at: Optional[str]
    masked_label: Optional[str]
    priority: int
    status: int
