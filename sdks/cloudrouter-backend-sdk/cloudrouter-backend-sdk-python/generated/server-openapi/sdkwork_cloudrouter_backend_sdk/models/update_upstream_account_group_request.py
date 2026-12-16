from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_billing_schedule import UpstreamAccountGroupBillingSchedule


@dataclass
class UpdateUpstreamAccountGroupRequest:
    """Update upstream account group request schema exposed by Cloud Router."""
    billing_schedule: Optional[UpstreamAccountGroupBillingSchedule] = None
    description: Optional[str] = None
    environment: Optional[int] = None
    fallback_mode: Optional[str] = None
    group_name: Optional[str] = None
    group_type: Optional[str] = None
    is_default: Optional[bool] = None
    modalities: Optional[List[str]] = None
    model_blacklist: Optional[List[Dict[str, Any]]] = None
    model_whitelist: Optional[List[Dict[str, Any]]] = None
    priority: Optional[int] = None
    routing_strategy: Optional[str] = None
    sale_multiplier: Optional[str] = None
    status: Optional[int] = None
    supported_models: Optional[List[Dict[str, Any]]] = None
    supported_vendors: Optional[List[str]] = None
    tags: Optional[List[str]] = None
