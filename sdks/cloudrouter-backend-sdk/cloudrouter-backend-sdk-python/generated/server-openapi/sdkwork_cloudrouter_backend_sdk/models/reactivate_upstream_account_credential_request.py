from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ReactivateUpstreamAccountCredentialRequest:
    """Reactivate upstream account credential request schema exposed by Cloud Router."""
    credential_name: str
    priority: Optional[int] = None
