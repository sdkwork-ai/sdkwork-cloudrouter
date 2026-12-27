from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DiscoverUpstreamAccountModelsRequest:
    """Discover upstream account models request schema exposed by Cloud Router."""
    auth_method_code: str
    base_url: str
    supplier_id: str
    account_id: Optional[str] = None
    api_key: Optional[str] = None
    timeout_ms: Optional[int] = None
