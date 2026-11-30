from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingProductRegionFacet:
    """Official pricing product region facet schema exposed by Cloud Router."""
    code: str
    count: str
    id: str
