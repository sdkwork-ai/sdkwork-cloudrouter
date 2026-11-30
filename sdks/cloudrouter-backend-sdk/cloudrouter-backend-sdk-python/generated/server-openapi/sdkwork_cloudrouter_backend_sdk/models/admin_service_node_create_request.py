from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminServiceNodeCreateRequest:
    """AdminServiceNodeCreateRequest contract."""
    name: str
    base_url: Optional[str] = None
    deployment_profile: Optional[str] = None
    domain: Optional[str] = None
    domains: Optional[List[str]] = None
    ip: Optional[str] = None
    remark: Optional[str] = None
    status: Optional[str] = None
