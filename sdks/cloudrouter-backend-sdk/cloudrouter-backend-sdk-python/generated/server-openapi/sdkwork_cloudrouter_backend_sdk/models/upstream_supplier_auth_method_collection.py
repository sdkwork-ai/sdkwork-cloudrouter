from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_auth_method import UpstreamSupplierAuthMethod


@dataclass
class UpstreamSupplierAuthMethodCollection:
    """Upstream supplier auth method collection schema exposed by Cloud Router."""
    id: str
    items: List[UpstreamSupplierAuthMethod]
