from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_verification import UpstreamAccountVerification


@dataclass
class UpstreamAccountVerificationResponse:
    """Upstream account verification response schema exposed by Cloud Router."""
    item: UpstreamAccountVerification
