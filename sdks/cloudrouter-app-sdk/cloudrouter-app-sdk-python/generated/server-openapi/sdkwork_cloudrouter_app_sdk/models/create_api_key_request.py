from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class CreateApiKeyRequest:
    """Create api key request schema exposed by Cloud Router."""
    expires: str
    ip_limit: str
    is_unlimited_quota: bool
    modalities: List[str]
    name: str
    quota: str
    account_group: Optional[str] = None
    account_groups: Optional[List[str]] = None
    chain: Optional[Dict[str, Any]] = None
    default_for_runtime: Optional[bool] = None
    group_routing_policies: Optional[List[Dict[str, Any]]] = None
