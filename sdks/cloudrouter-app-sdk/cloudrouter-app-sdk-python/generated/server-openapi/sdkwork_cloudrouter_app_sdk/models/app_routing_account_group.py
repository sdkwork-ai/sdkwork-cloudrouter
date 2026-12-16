from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_supported_model_entry import AppRoutingSupportedModelEntry


@dataclass
class AppRoutingAccountGroup:
    """App routing account group schema exposed by Cloud Router."""
    authorized: bool
    available_account_count: str
    description: str
    fallback_mode: str
    group_code: str
    group_name: str
    id: str
    member_account_count: str
    resource_codes: List[str]
    resource_group_codes: List[str]
    routing_strategy: str
    sale_multiplier: str
    status: str
    supported_models: List[AppRoutingSupportedModelEntry]
    supported_vendors: List[str]
    modalities: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    vendor_code: Optional[str] = None
