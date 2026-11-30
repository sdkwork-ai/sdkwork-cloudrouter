from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminOfficialRateAnchor:
    """Official catalog rate row a price setting anchors on, loaded under the official catalog scope (0, 0) with an active official_reference book."""
    catalog_key: str
    currency_code: str
    meter_code: str
    meter_display_name: str
    operation_code: str
    product_code: str
    provider_code: str
    rate_code: str
    region_code: str
    resource_code: str
    resource_type: str
    unit_code: str
    unit_price: str
    unit_size: str
    vendor_code: str
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
