from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_api_key_account_group import AppRoutingApiKeyAccountGroup


@dataclass
class AppRoutingApiKey:
    """App routing api key schema exposed by Cloud Router."""
    account_groups: List[AppRoutingApiKeyAccountGroup]
    created_at: str
    display_key: str
    id: str
    name: str
    status: str
    total_usage: str
