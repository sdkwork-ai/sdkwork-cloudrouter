from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminDefaultRegionItem:
    """Admin default region item schema exposed by Cloud Router."""
    catalog_key: str
    currency_code: str
    default_region_code: str
    id: str
    product_code: str
    status: str
    vendor_code: str
    version: str
    created_at: Optional[str] = None
    description: Optional[str] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    provider_code: Optional[str] = None
    resource_code: Optional[str] = None
    updated_at: Optional[str] = None
