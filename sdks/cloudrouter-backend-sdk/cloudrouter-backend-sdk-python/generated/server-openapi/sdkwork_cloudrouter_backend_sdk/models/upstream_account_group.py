from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_billing_schedule import UpstreamAccountGroupBillingSchedule
    from .upstream_account_group_model_list_entry import UpstreamAccountGroupModelListEntry


@dataclass
class UpstreamAccountGroup:
    """Upstream account group schema exposed by Cloud Router."""
    description: Optional[str]
    environment: Optional[int]
    fallback_mode: str
    group_code: str
    group_name: str
    group_type: str
    id: str
    is_default: bool
    priority: int
    routing_strategy: str
    sale_multiplier: str
    status: int
    supported_models: List[UpstreamAccountGroupModelListEntry]
    supported_vendors: List[str]
    tags: List[str]
    version: str
    billing_schedule: Optional[UpstreamAccountGroupBillingSchedule] = None
    group_name_i18n: Optional[str] = None
    modalities: Optional[List[str]] = None
    model_blacklist: Optional[List[UpstreamAccountGroupModelListEntry]] = None
    model_whitelist: Optional[List[UpstreamAccountGroupModelListEntry]] = None
