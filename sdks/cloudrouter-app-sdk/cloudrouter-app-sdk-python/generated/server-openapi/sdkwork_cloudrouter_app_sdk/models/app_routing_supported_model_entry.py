from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingSupportedModelEntry:
    """App routing supported model entry schema exposed by Cloud Router."""
    models: List[str]
    vendor_code: str
