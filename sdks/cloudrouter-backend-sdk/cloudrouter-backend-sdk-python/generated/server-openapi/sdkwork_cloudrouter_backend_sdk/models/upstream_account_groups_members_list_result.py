from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_member_list_response import UpstreamAccountGroupMemberListResponse


@dataclass
class UpstreamAccountGroupsMembersListResult:
    """Upstream account groups members list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
