from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class MarkNotificationPopupSeenResponse:
    """Mark notification popup seen response schema exposed by Cloud Router."""
    state: str
    updated: bool
