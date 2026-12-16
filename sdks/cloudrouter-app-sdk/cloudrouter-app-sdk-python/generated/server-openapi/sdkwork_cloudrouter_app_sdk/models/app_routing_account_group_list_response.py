from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_account_group import AppRoutingAccountGroup
    from .page_info import PageInfo


@dataclass
class AppRoutingAccountGroupListResponse:
    """App routing account group list response schema exposed by Cloud Router."""
    items: List[AppRoutingAccountGroup]
    page_info: PageInfo
