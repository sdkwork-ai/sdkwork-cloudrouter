from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_export_page import DataCenterExportPage


@dataclass
class DataCenterExportsListResult:
    """Data center exports list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
