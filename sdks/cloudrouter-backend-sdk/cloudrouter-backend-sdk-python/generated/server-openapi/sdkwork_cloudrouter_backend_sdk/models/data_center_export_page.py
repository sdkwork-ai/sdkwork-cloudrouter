from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_export import DataCenterExport
    from .page_info import PageInfo


@dataclass
class DataCenterExportPage:
    """Data center export page schema exposed by Cloud Router."""
    items: List[DataCenterExport]
    page_info: PageInfo
