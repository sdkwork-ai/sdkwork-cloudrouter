from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_member_collection_response import UpstreamAccountGroupMemberCollectionResponse


@dataclass
class UpstreamAccountGroupsMembersUpdateResult:
    """Upstream account groups members update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
