from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingMeterFacet:
    """Official pricing meter facet schema exposed by Cloud Router."""
    code: str
    count: str
    display_name: str
    id: str
    unit_code: str
