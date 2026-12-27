from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRegistryRegistration:
    """Registration result."""
    endpoint: str
    expires_at_ms: int
    instance_id: str
    lease_id: str
