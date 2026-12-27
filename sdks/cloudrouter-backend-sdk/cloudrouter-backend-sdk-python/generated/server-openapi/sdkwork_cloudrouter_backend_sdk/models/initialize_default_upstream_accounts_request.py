from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class InitializeDefaultUpstreamAccountsRequest:
    """Initialize default upstream accounts request schema exposed by Cloud Router."""
    locale: Optional[str] = None
