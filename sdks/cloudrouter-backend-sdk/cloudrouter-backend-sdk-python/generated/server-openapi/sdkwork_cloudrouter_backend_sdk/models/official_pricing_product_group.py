from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_pricing_rate import OfficialPricingRate
    from .official_pricing_region_option import OfficialPricingRegionOption


@dataclass
class OfficialPricingProductGroup:
    """Official pricing product group schema exposed by Cloud Router."""
    available_regions: List[OfficialPricingRegionOption]
    currency_code: str
    default_region_code: str
    group_codes: List[str]
    group_key: str
    price_book_code: str
    price_book_version: str
    product_code: str
    product_display_name: str
    product_kind: str
    provider_code: str
    rates: List[OfficialPricingRate]
    region_code: str
    region_fallback: bool
    resource_code: str
    resource_display_name: str
    resource_type: str
    vendor_code: str
    catalog_key: Optional[str] = None
