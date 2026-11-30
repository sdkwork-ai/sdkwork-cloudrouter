from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_pricing_product_catalog_response import OfficialPricingProductCatalogResponse


@dataclass
class OfficialProductsListResult:
    """Official products list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
