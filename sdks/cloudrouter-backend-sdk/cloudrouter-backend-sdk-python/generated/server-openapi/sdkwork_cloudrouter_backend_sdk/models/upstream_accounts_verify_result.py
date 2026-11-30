from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_verification_response import UpstreamAccountVerificationResponse


@dataclass
class UpstreamAccountsVerifyResult:
    """Upstream accounts verify result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
