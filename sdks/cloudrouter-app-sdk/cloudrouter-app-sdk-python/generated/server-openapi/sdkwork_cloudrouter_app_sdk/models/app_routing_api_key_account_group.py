from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingApiKeyAccountGroup:
    """App routing api key account group schema exposed by Cloud Router."""
    code: str
    id: str
    name: str
