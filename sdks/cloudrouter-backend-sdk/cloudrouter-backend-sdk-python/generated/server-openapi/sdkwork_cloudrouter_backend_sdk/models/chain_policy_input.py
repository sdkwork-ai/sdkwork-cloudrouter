from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ChainPolicyInput:
    """Chain policy input schema exposed by Cloud Router."""
    concurrency: Optional[Dict[str, Any]] = None
    ip_access: Optional[Dict[str, Any]] = None
    policy_name: Optional[str] = None
    stages: Optional[Dict[str, Any]] = None
