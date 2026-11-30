from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingProductVendorFacet:
    """Official pricing product vendor facet schema exposed by Cloud Router."""
    code: str
    count: str
    id: str
