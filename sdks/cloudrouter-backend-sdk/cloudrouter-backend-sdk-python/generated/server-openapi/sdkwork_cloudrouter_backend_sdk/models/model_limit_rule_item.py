from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ModelLimitRuleItem:
    """ModelLimitRuleItem contract."""
    account_group: str
    account_group_id: str
    account_group_name: str
    id: str
    model: str
    rpm: float
    status: str
    tpm: float
