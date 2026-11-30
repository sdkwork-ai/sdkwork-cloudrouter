from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_recharge_package import AdminRechargePackage
    from .page_info import PageInfo


@dataclass
class RechargePackagePage:
    """RechargePackagePage contract."""
    items: List[AdminRechargePackage]
    page_info: PageInfo
