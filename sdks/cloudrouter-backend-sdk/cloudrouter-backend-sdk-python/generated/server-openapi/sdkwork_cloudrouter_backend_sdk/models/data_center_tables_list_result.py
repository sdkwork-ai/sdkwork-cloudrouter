from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_table_page import DataCenterTablePage


@dataclass
class DataCenterTablesListResult:
    """Data center tables list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
