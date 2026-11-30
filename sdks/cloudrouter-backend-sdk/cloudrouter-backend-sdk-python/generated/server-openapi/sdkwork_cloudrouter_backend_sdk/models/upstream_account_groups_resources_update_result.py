from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_resource_collection_response import UpstreamAccountGroupResourceCollectionResponse


@dataclass
class UpstreamAccountGroupsResourcesUpdateResult:
    """Upstream account groups resources update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
