from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_resource_entitlement_input import UpstreamResourceEntitlementInput


@dataclass
class ReplaceUpstreamAccountGroupResourcesRequest:
    """Replace upstream account group resources request schema exposed by Cloud Router."""
    items: List[UpstreamResourceEntitlementInput]
