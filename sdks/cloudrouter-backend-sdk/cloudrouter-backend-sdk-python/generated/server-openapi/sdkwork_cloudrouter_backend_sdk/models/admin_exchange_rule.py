from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminExchangeRule:
    """Admin exchange rule schema exposed by Cloud Router."""
    id: str
    rate: str
    source_asset_type: str
    status: str
    target_asset_type: str
