from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpdateApiKeyRequest:
    """Update api key request schema exposed by Cloud Router."""
    account_group: Optional[str] = None
    account_groups: Optional[List[str]] = None
    chain: Optional[Dict[str, Any]] = None
    default_for_runtime: Optional[bool] = None
    expires: Optional[str] = None
    group_routing_policies: Optional[List[Dict[str, Any]]] = None
    ip_limit: Optional[str] = None
    is_unlimited_quota: Optional[bool] = None
    modalities: Optional[List[str]] = None
    name: Optional[str] = None
    quota: Optional[str] = None
