from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingModelStats:
    """App routing model stats schema exposed by Cloud Router."""
    lat: str
    m: str
    req: str
    sr: str
    tok: str
