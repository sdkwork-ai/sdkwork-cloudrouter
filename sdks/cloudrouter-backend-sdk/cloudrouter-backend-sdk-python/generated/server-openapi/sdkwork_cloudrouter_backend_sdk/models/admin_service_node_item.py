from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminServiceNodeItem:
    """AdminServiceNodeItem contract."""
    base_url: str
    deployment_profile: str
    domain: str
    domains: List[str]
    health_status: str
    id: str
    ip: str
    name: str
    remark: str
    status: str
    updated_at: str
