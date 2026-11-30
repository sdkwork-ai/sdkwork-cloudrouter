from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_auth_method_input import UpstreamSupplierAuthMethodInput


@dataclass
class ReplaceUpstreamSupplierAuthMethodsRequest:
    """Replace upstream supplier auth methods request schema exposed by Cloud Router."""
    items: List[UpstreamSupplierAuthMethodInput]
