from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_table import DataCenterTable
    from .page_info import PageInfo


@dataclass
class DataCenterTablePage:
    """Data center table page schema exposed by Cloud Router."""
    items: List[DataCenterTable]
    page_info: PageInfo
