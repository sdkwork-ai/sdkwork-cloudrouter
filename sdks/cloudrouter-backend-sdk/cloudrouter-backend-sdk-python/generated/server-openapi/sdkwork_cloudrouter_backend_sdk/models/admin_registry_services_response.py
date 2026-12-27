from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRegistryServicesResponse:
    """Live registry services."""
    services: List[str]
