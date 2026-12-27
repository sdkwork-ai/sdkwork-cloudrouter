from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .initialize_official_upstream_account_groups_response import InitializeOfficialUpstreamAccountGroupsResponse


@dataclass
class UpstreamAccountGroupsInitializeOfficialResult:
    """Upstream account groups initialize official result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
