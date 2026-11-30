from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountVerification:
    """Upstream account verification schema exposed by Cloud Router."""
    account_id: str
    credential_id: str
    endpoint_id: str
    id: str
    latency_ms: str
    message: str
    status_code: Optional[int]
    success: bool
    supplier_code: str
    verified_at: str
