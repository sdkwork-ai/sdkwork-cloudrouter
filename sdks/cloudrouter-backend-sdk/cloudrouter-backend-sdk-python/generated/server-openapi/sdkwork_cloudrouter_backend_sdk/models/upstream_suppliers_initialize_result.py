from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_initialization_response import UpstreamSupplierInitializationResponse


@dataclass
class UpstreamSuppliersInitializeResult:
    """Upstream suppliers initialize result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
