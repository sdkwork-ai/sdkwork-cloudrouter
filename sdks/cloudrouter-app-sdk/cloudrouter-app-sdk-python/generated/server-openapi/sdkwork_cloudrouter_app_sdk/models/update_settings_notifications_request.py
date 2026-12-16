from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpdateSettingsNotificationsRequest:
    """Update settings notifications request schema exposed by Cloud Router."""
    api_monitor: bool
    bill_reminder: bool
    quota_warning: bool
