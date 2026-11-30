from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamResourceEntitlementInput:
    """Upstream resource entitlement input schema exposed by Cloud Router."""
    grant_type: Optional[str] = None
    priority: Optional[int] = None
    resource_code: Optional[str] = None
    resource_group_code: Optional[str] = None
    status: Optional[int] = None
