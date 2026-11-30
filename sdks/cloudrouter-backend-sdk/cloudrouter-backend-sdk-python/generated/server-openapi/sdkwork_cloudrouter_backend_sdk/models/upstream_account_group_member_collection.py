from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_member import UpstreamAccountGroupMember


@dataclass
class UpstreamAccountGroupMemberCollection:
    """Upstream account group member collection schema exposed by Cloud Router."""
    id: str
    items: List[UpstreamAccountGroupMember]
