from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .acknowledge_notification_response import AcknowledgeNotificationResponse


@dataclass
class NotificationsAcknowledgeCreateResult:
    """Notifications acknowledge create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
