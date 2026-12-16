from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingFormulaTerm:
    """Official pricing formula term schema exposed by Cloud Router."""
    coefficient: str
    dimension_code: str
    term_code: str
