from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .usage_attribution_view import UsageAttributionView


@dataclass
class AdminRecordLogItem:
    """Admin record log item schema exposed by Cloud Router."""
    attribution: UsageAttributionView
    base_input_price: str
    base_output_price: str
    cache_read_price: str
    cache_read_tokens: str
    cost: str
    currency: str
    error_code: str
    error_message: str
    error_type: str
    gateway_request_id: str
    group: str
    http_method: str
    http_status: int
    id: str
    input_tokens: str
    ip: str
    is_stream: bool
    model: str
    multiplier: str
    output_tokens: str
    path: str
    points: str
    points_per_unit: str
    provider_native_model: str
    reasoning_effort: str
    region_code: str
    requested_model_catalog_key: str
    status: str
    time: str
    token_name: str
    total_time: str
    ttft: str
    type: str
    unit_size: str
    user: str
    user_agent: str
    membership_seat_assignment_id: Optional[str] = None
    membership_seat_no: Optional[str] = None
    membership_subscription_id: Optional[str] = None
    membership_subscription_status: Optional[str] = None
    original_currency_amount: Optional[str] = None
    original_currency_code: Optional[str] = None
