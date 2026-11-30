from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_default_region_item import AdminDefaultRegionItem
    from .page_info import PageInfo


@dataclass
class AdminDefaultRegionListResponse:
    """Admin default region list response schema exposed by Cloud Router."""
    items: List[AdminDefaultRegionItem]
    page_info: PageInfo
