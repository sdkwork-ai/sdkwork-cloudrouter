from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_supplier_auth_method import UpstreamSupplierAuthMethod


@dataclass
class UpstreamSupplierAuthMethodListResponse:
    """Upstream supplier auth method list response schema exposed by Cloud Router."""
    items: List[UpstreamSupplierAuthMethod]
    page_info: PageInfo
