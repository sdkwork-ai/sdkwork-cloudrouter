from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_record_currency_amount import AdminRecordCurrencyAmount


@dataclass
class AdminRecordSummary:
    """Complete request and consumption totals for one attributed seat."""
    cache_read_tokens: str
    costs: List[AdminRecordCurrencyAmount]
    input_tokens: str
    output_tokens: str
    points: str
    request_count: str
    resolved_seat_request_count: str
    seat_id: str
    total_tokens: str
    unresolved_seat_request_count: str
    enterprise_order_id: Optional[str] = None
    first_request_at: Optional[str] = None
    last_request_at: Optional[str] = None
