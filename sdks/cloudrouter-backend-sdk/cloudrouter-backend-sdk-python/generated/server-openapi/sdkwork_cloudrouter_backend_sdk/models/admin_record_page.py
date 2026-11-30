from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_record_log_item import AdminRecordLogItem
    from .page_info import PageInfo


@dataclass
class AdminRecordPage:
    """Admin record page schema exposed by Cloud Router."""
    items: List[AdminRecordLogItem]
    page_info: PageInfo
