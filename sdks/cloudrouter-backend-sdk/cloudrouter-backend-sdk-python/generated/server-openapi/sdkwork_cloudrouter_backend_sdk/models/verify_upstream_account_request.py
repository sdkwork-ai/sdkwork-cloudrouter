from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class VerifyUpstreamAccountRequest:
    """Verify upstream account request schema exposed by Cloud Router."""
    credential_id: Optional[str] = None
    endpoint_id: Optional[str] = None
    timeout_ms: Optional[int] = None
