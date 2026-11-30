from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_account_group import UpstreamAccountGroup


@dataclass
class UpstreamAccountGroupListResponse:
    """Upstream account group list response schema exposed by Cloud Router."""
    items: List[UpstreamAccountGroup]
    page_info: PageInfo
