from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingModelGroupDefaultRequest:
    """App routing model group default request schema exposed by Cloud Router."""
    scope: str
    account_group: Optional[str] = None
    account_groups: Optional[List[str]] = None
    modality: Optional[str] = None
    model: Optional[str] = None
    vendor_code: Optional[str] = None
