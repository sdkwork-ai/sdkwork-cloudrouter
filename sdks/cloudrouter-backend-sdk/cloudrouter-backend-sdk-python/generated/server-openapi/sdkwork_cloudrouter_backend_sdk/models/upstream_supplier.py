from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .llm_protocol_config import LlmProtocolConfig
    from .upstream_supplier_model_list_entry import UpstreamSupplierModelListEntry


@dataclass
class UpstreamSupplier:
    """Upstream supplier schema exposed by Cloud Router."""
    adapter_code: str
    balance_amount: Optional[str]
    balance_currency: Optional[str]
    balance_updated_at: Optional[str]
    default_base_url: Optional[str]
    default_vendor_code: Optional[str]
    description: Optional[str]
    display_name: str
    docs_url: Optional[str]
    environment: int
    health_status: int
    id: str
    model_blacklist: List[UpstreamSupplierModelListEntry]
    model_whitelist: List[UpstreamSupplierModelListEntry]
    protocol_code: str
    protocols: List[LlmProtocolConfig]
    region_code: Optional[str]
    sort_order: int
    status: int
    supplier_code: str
    supplier_name: str
    supplier_type: str
    updated_at: str
    uuid: str
    version: str
    website_url: Optional[str]
