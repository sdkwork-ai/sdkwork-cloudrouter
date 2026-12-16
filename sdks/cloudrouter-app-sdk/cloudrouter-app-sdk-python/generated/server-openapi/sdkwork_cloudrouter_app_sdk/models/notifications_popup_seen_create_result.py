from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .mark_notification_popup_seen_response import MarkNotificationPopupSeenResponse


@dataclass
class NotificationsPopupSeenCreateResult:
    """Notifications popup seen create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
