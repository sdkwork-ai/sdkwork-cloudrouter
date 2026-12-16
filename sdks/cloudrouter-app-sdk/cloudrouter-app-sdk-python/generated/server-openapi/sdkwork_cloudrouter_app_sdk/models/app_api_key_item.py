from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppApiKeyItem:
    """Updated API key metadata. Secret material is never returned by update operations."""
    account_group: str
    account_group_name: str
    account_groups: List[str]
    created: str
    default_for_runtime: bool
    expires: str
    id: str
    ip_limit: str
    masked_key: str
    modalities: List[str]
    name: str
    quota: str
    status: str
    used_quota: str
    group_bindings: Optional[List[Dict[str, Any]]] = None
    rate: Optional[str] = None
    raw_key: Optional[str] = None
