from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AcknowledgeNotificationResponse:
    """Acknowledge notification response schema exposed by Cloud Router."""
    state: str
    updated: bool
