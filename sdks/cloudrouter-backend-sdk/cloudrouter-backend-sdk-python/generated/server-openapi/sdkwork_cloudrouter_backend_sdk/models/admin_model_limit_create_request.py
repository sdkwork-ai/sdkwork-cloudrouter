from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminModelLimitCreateRequest:
    """AdminModelLimitCreateRequest contract."""
    account_group: str
    model: str
    rpm: float
    tpm: str
