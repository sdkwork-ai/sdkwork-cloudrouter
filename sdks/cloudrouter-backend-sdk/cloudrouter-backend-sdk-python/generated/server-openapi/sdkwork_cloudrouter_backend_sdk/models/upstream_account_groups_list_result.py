from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_list_response import UpstreamAccountGroupListResponse


@dataclass
class UpstreamAccountGroupsListResult:
    """Upstream account groups list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
