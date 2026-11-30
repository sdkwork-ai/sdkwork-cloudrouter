from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_audit import DataCenterAudit
    from .page_info import PageInfo


@dataclass
class DataCenterAuditPage:
    """Data center audit page schema exposed by Cloud Router."""
    items: List[DataCenterAudit]
    page_info: PageInfo
