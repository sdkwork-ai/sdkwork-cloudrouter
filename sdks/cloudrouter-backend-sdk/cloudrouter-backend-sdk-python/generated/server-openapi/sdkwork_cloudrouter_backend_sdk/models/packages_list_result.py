from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .recharge_package_page import RechargePackagePage


@dataclass
class PackagesListResult:
    """Packages list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
