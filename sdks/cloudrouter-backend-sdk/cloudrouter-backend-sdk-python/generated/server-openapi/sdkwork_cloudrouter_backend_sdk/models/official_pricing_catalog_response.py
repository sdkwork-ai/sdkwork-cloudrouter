from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_pricing_group_facet import OfficialPricingGroupFacet
    from .official_pricing_meter_facet import OfficialPricingMeterFacet
    from .official_pricing_rate import OfficialPricingRate
    from .official_pricing_region_facet import OfficialPricingRegionFacet
    from .official_pricing_value_facet import OfficialPricingValueFacet
    from .page_info import PageInfo


@dataclass
class OfficialPricingCatalogResponse:
    """Official pricing catalog response schema exposed by Cloud Router."""
    currencies: List[OfficialPricingValueFacet]
    groups: List[OfficialPricingGroupFacet]
    items: List[OfficialPricingRate]
    meters: List[OfficialPricingMeterFacet]
    page_info: PageInfo
    regions: List[OfficialPricingRegionFacet]
    vendors: List[OfficialPricingValueFacet]
