from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_price_setting_resolution import AdminPriceSettingResolution


@dataclass
class PriceSettingsRetrieveResult:
    """Price settings retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
