from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_account import UpstreamAccount


@dataclass
class UpstreamAccountListResponse:
    """Upstream account list response schema exposed by Cloud Router."""
    items: List[UpstreamAccount]
    page_info: PageInfo
