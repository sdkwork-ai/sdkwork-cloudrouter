from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ChainPolicyResult:
    """Chain policy result schema exposed by Cloud Router."""
    item: Dict[str, Any]
