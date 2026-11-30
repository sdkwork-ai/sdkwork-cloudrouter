from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_source import DataCenterSource
    from .page_info import PageInfo


@dataclass
class DataCenterSourcePage:
    """Data center source page schema exposed by Cloud Router."""
    items: List[DataCenterSource]
    page_info: PageInfo
