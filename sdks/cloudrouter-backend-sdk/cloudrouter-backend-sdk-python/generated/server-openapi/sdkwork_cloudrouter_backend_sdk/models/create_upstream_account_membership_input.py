from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_model_list_entry import UpstreamAccountGroupModelListEntry


@dataclass
class CreateUpstreamAccountMembershipInput:
    """Create upstream account membership input schema exposed by Cloud Router."""
    group_id: str
    enabled: Optional[bool] = None
    priority: Optional[int] = None
    routing_weight: Optional[int] = None
    supported_models: Optional[List[UpstreamAccountGroupModelListEntry]] = None
