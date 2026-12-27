from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamSupplierInitialization:
    """Upstream supplier initialization schema exposed by Cloud Router."""
    created: int
    skipped: int
    total: int
    updated: int
