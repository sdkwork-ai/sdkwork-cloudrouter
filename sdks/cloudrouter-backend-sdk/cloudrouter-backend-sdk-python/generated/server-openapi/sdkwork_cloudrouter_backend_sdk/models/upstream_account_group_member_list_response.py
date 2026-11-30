from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_account_group_member import UpstreamAccountGroupMember


@dataclass
class UpstreamAccountGroupMemberListResponse:
    """Upstream account group member list response schema exposed by Cloud Router."""
    items: List[UpstreamAccountGroupMember]
    page_info: PageInfo
