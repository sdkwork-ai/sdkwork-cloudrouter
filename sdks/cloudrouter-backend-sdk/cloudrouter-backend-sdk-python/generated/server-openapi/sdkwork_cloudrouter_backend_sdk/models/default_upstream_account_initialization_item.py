from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DefaultUpstreamAccountInitializationItem:
    """Default upstream account initialization item schema exposed by Cloud Router."""
    account_code: str
    account_name: str
    group_codes: List[str]
    status: str
    supplier_code: str
    supplier_type: str
    vendor_code: str
    vendor_name: str
