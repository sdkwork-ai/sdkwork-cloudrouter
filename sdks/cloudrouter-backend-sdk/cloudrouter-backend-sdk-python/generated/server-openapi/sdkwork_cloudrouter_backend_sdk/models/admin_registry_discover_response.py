from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRegistryDiscoverResponse:
    """Discovery preview."""
    service_name: str
    targets: List[Dict[str, Any]]
