from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UsageAttributionView:
    """Immutable request-time usage attribution for one request log row. Nullable references stay unknown for legacy rows instead of being inferred."""
    seat_status: str
    status: str
    application_id: Optional[str] = None
    authorization_organization_id: Optional[str] = None
    authorization_organization_name_snapshot: Optional[str] = None
    billing_organization_id: Optional[str] = None
    billing_organization_name_snapshot: Optional[str] = None
    billing_wallet_id: Optional[str] = None
    commerce_order_id: Optional[str] = None
    commerce_payment_id: Optional[str] = None
    commerce_subscription_id: Optional[str] = None
    enterprise_order_id: Optional[str] = None
    enterprise_order_no: Optional[str] = None
    membership_seat_assignment_id: Optional[str] = None
    membership_seat_no: Optional[str] = None
    membership_subscription_id: Optional[str] = None
    membership_subscription_status: Optional[str] = None
    reason_code: Optional[str] = None
    resolved_at_epoch_millis: Optional[str] = None
    seat_allocation_method: Optional[str] = None
    seat_assigned_at_epoch_millis: Optional[str] = None
    seat_id: Optional[str] = None
    seat_name_snapshot: Optional[str] = None
    seat_policy_id: Optional[str] = None
    snapshot: Optional[Dict[str, str]] = None
    tenant_id: Optional[str] = None
    user_id: Optional[str] = None
    user_name_snapshot: Optional[str] = None
