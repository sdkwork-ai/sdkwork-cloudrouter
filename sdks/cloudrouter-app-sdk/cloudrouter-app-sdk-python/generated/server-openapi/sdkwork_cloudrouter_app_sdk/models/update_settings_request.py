from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .update_settings_notifications_request import UpdateSettingsNotificationsRequest


@dataclass
class UpdateSettingsRequest:
    """Update settings request schema exposed by Cloud Router."""
    language: str
    notifications: UpdateSettingsNotificationsRequest
    timezone: str
    webhook_url: str
