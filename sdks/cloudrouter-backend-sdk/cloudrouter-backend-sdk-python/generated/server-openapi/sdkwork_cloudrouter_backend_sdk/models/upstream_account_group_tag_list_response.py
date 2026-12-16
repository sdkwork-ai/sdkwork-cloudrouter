from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_account_group_tag import UpstreamAccountGroupTag


@dataclass
class UpstreamAccountGroupTagListResponse:
    """Upstream account group tag list response schema exposed by Cloud Router."""
    items: List[UpstreamAccountGroupTag]
    page_info: PageInfo
