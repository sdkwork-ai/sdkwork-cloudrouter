from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class CreateUpstreamAccountCredentialRequest:
    """Create upstream account credential request schema exposed by Cloud Router."""
    credential_name: str
    secret: str
    expires_at: Optional[str] = None
    priority: Optional[int] = None
