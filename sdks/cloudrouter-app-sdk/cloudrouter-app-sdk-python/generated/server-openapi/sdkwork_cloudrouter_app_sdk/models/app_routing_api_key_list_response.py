from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_api_key import AppRoutingApiKey
    from .page_info import PageInfo


@dataclass
class AppRoutingApiKeyListResponse:
    """App routing api key list response schema exposed by Cloud Router."""
    items: List[AppRoutingApiKey]
    page_info: PageInfo
