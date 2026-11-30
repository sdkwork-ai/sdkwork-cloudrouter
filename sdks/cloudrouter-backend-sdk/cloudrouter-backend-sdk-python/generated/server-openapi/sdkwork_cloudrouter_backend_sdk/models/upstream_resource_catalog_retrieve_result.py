from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_resource_catalog_response import UpstreamResourceCatalogResponse


@dataclass
class UpstreamResourceCatalogRetrieveResult:
    """Upstream resource catalog retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
