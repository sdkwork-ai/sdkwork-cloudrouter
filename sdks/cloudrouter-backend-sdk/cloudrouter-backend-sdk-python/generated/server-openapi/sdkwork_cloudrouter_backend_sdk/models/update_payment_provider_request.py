from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpdatePaymentProviderRequest:
    """Update payment provider request schema exposed by Cloud Router."""
    reason: str
    display_name: Optional[str] = None
    display_name_i18n: Optional[Dict[str, str]] = None
    sort_order: Optional[str] = None
    status: Optional[str] = None
