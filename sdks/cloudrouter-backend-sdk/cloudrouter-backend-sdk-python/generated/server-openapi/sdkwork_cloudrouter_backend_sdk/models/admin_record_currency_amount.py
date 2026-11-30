from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRecordCurrencyAmount:
    """Currency-scoped admin record cost total."""
    amount: str
    currency: str
