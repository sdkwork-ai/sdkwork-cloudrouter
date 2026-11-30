from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_member_collection import UpstreamAccountGroupMemberCollection


@dataclass
class UpstreamAccountGroupMemberCollectionResponse:
    """Upstream account group member collection response schema exposed by Cloud Router."""
    item: UpstreamAccountGroupMemberCollection
