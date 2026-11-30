from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_source_page import DataCenterSourcePage


@dataclass
class DataSourcesListResult:
    """Data sources list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
