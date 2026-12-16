from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_api_key_item import AppApiKeyItem


@dataclass
class AppApiKeyRevealResponse:
    """App api key reveal response schema exposed by Cloud Router."""
    item: AppApiKeyItem
    raw_key: str
