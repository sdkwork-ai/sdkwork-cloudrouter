from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_pricing_formula_term import OfficialPricingFormulaTerm


@dataclass
class OfficialPricingFormula:
    """Official pricing formula schema exposed by Cloud Router."""
    constant_units: str
    formula_code: str
    formula_version: str
    quantity_coefficient: str
    terms: List[OfficialPricingFormulaTerm]
    maximum_units: Optional[str] = None
    minimum_units: Optional[str] = None
