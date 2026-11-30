from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .llm_protocol_config import LlmProtocolConfig
    from .upstream_supplier_model_list_entry import UpstreamSupplierModelListEntry


@dataclass
class UpdateUpstreamSupplierRequest:
    """Update upstream supplier request schema exposed by Cloud Router."""
    adapter_code: Optional[str] = None
    default_base_url: Optional[str] = None
    default_vendor_code: Optional[str] = None
    description: Optional[str] = None
    display_name: Optional[str] = None
    docs_url: Optional[str] = None
    environment: Optional[int] = None
    model_blacklist: Optional[List[UpstreamSupplierModelListEntry]] = None
    model_whitelist: Optional[List[UpstreamSupplierModelListEntry]] = None
    protocols: Optional[List[LlmProtocolConfig]] = None
    region_code: Optional[str] = None
    sort_order: Optional[int] = None
    status: Optional[int] = None
    supplier_name: Optional[str] = None
    supplier_type: Optional[str] = None
    website_url: Optional[str] = None
