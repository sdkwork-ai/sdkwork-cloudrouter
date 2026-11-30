from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingRefreshResponse:
    """Official pricing refresh response schema exposed by Cloud Router."""
    catalog_version: str
    changed: bool
    deprecated_price_setting_count: int
    mode: str
    model_count: int
    price_book_count: int
    price_count: int
    rate_count: int
    removed_price_setting_count: int
    restored_price_setting_count: int
    snapshot_id: str
    source: str
    sync_run_id: str
    synced: bool
    vendor_count: int
