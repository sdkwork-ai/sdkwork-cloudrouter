from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_member_input import UpstreamAccountGroupMemberInput


@dataclass
class ReplaceUpstreamAccountGroupMembersRequest:
    """Replace upstream account group members request schema exposed by Cloud Router."""
    items: List[UpstreamAccountGroupMemberInput]
