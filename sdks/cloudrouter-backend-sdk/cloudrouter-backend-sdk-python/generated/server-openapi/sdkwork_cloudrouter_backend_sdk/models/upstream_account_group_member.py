from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_model_list_entry import UpstreamAccountGroupModelListEntry


@dataclass
class UpstreamAccountGroupMember:
    """Upstream account group member schema exposed by Cloud Router."""
    account_code: str
    account_id: str
    account_name: str
    enabled: bool
    id: str
    priority: int
    routing_weight: int
    status: int
    supported_models: List[UpstreamAccountGroupModelListEntry]
