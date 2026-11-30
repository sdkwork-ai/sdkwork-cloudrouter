from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_pricing_product_group import OfficialPricingProductGroup
    from .official_pricing_product_group_facet import OfficialPricingProductGroupFacet
    from .official_pricing_product_region_facet import OfficialPricingProductRegionFacet
    from .official_pricing_product_vendor_facet import OfficialPricingProductVendorFacet
    from .page_info import PageInfo


@dataclass
class OfficialPricingProductCatalogResponse:
    """Official pricing product catalog response schema exposed by Cloud Router."""
    groups: List[OfficialPricingProductGroupFacet]
    items: List[OfficialPricingProductGroup]
    page_info: PageInfo
    regions: List[OfficialPricingProductRegionFacet]
    vendors: List[OfficialPricingProductVendorFacet]
