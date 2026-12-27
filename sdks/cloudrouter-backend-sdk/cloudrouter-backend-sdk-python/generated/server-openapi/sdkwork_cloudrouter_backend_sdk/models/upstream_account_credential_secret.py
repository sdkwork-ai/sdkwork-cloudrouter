from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountCredentialSecret:
    """Upstream account credential secret schema exposed by Cloud Router."""
    account_id: str
    auth_method_code: str
    credential_name: str
    credential_version: str
    id: str
    is_active: bool
    masked_label: Optional[str]
    secret: str
    status: int
