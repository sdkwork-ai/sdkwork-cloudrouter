from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRegistryRegisterRequest:
    """Register an instance."""
    endpoint: str
    instance_id: str
    service_name: str
    lease_ttl_seconds: Optional[int] = None
    metadata: Optional[Dict[str, str]] = None
    priority: Optional[int] = None
    region: Optional[str] = None
    version: Optional[str] = None
    weight: Optional[int] = None
    zone: Optional[str] = None
