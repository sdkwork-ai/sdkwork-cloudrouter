from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingModelGroupDefault:
    """App routing model group default schema exposed by Cloud Router."""
    account_group_code: str
    account_group_id: str
    account_group_name: str
    modality: str
    model: str
    priority: int
    scope: str
    vendor_code: str
