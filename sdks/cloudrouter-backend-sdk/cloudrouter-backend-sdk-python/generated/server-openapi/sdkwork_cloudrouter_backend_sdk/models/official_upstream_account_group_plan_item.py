from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialUpstreamAccountGroupPlanItem:
    """Official upstream account group plan item schema exposed by Cloud Router."""
    group_code: str
    group_name: str
    group_type: str
    vendor_code: str
    vendor_name: str
