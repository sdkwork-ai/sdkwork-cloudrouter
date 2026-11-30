from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UsageAttributionView:
    """Immutable request-time attribution. Nullable references remain unknown rather than being inferred for legacy rows."""
    status: str
    seat_status: str
    tenant_id: Optional[str] = None
    user_id: Optional[str] = None
    authorization_organization_id: Optional[str] = None
    billing_organization_id: Optional[str] = None
    application_id: Optional[str] = None
    enterprise_order_id: Optional[str] = None
    enterprise_order_no: Optional[str] = None
    seat_id: Optional[str] = None
    seat_name_snapshot: Optional[str] = None
    seat_assigned_at_epoch_millis: Optional[str] = None
    seat_allocation_method: Optional[str] = None
    seat_policy_id: Optional[str] = None
    user_name_snapshot: Optional[str] = None
    authorization_organization_name_snapshot: Optional[str] = None
    billing_organization_name_snapshot: Optional[str] = None
    reason_code: Optional[str] = None
    resolved_at_epoch_millis: Optional[str] = None
    commerce_order_id: Optional[str] = None
    commerce_subscription_id: Optional[str] = None
    commerce_payment_id: Optional[str] = None
    billing_wallet_id: Optional[str] = None
    snapshot: Optional[Dict[str, Any]] = None
