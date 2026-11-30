from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamResourceEntitlement:
    """Upstream resource entitlement schema exposed by Cloud Router."""
    grant_type: str
    id: str
    priority: int
    resource_code: str
    resource_group_code: str
    status: int
