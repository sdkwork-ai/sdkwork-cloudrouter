from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .usage_log_item import UsageLogItem


@dataclass
class UsageLogsResponse:
    """Usage logs response schema exposed by Cloud Router."""
    items: List[UsageLogItem]
    page_info: PageInfo
