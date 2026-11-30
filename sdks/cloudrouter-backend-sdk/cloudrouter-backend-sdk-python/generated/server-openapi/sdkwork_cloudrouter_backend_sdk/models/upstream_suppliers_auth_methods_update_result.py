from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_auth_method_collection_response import UpstreamSupplierAuthMethodCollectionResponse


@dataclass
class UpstreamSuppliersAuthMethodsUpdateResult:
    """Upstream suppliers auth methods update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
