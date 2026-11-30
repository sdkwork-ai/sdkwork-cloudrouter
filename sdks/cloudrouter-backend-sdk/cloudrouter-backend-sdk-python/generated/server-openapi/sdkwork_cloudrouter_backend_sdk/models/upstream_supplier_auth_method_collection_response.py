from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_auth_method_collection import UpstreamSupplierAuthMethodCollection


@dataclass
class UpstreamSupplierAuthMethodCollectionResponse:
    """Upstream supplier auth method collection response schema exposed by Cloud Router."""
    item: UpstreamSupplierAuthMethodCollection
