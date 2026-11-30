from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ExchangeRuleMutationRequest:
    """Exchange rule mutation request schema exposed by Cloud Router."""
    rate: str
    source_asset_type: str
    target_asset_type: str
    status: Optional[str] = None
