from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .llm_protocol_config import LlmProtocolConfig


@dataclass
class UpstreamAccount:
    """Upstream account schema exposed by Cloud Router."""
    account_code: str
    account_name: str
    account_type: str
    auth_method_code: str
    contract_cost_multiplier: str
    default_base_url: Optional[str]
    environment: Optional[int]
    external_account_id: Optional[str]
    group_ids: List[str]
    health_status: int
    id: str
    mock_enabled: bool
    preferred_endpoint_id: Optional[str]
    protocols: List[LlmProtocolConfig]
    quota_limit: Optional[str]
    quota_used: Optional[str]
    region_code: Optional[str]
    rpm_limit: Optional[str]
    status: int
    supplier_code: str
    supplier_id: str
    timeout_ms: Optional[int]
    updated_at: str
    upstream_balance_amount: Optional[str]
    upstream_balance_currency: Optional[str]
    uuid: str
    version: str
