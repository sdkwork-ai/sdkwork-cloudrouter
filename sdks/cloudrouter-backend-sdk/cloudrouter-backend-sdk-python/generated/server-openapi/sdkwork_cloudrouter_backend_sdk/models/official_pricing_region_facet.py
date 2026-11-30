from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingRegionFacet:
    """Official pricing region facet schema exposed by Cloud Router."""
    code: str
    count: str
    id: str
