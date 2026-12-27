from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .create_upstream_account_membership_input import CreateUpstreamAccountMembershipInput
    from .llm_protocol_config import LlmProtocolConfig


@dataclass
class CreateUpstreamAccountRequest:
    """Create upstream account request schema exposed by Cloud Router."""
    account_name: str
    auth_method_code: str
    supplier_id: str
    account_code: Optional[str] = None
    account_type: Optional[str] = None
    api_key: Optional[str] = None
    contract_cost_multiplier: Optional[str] = None
    default_base_url: Optional[str] = None
    environment: Optional[int] = None
    external_account_id: Optional[str] = None
    memberships: Optional[List[CreateUpstreamAccountMembershipInput]] = None
    mock_enabled: Optional[bool] = None
    preferred_endpoint_id: Optional[str] = None
    protocols: Optional[List[LlmProtocolConfig]] = None
    quota_limit: Optional[str] = None
    region_code: Optional[str] = None
    rpm_limit: Optional[str] = None
    status: Optional[int] = None
    timeout_ms: Optional[int] = None
    upstream_balance_currency: Optional[str] = None
