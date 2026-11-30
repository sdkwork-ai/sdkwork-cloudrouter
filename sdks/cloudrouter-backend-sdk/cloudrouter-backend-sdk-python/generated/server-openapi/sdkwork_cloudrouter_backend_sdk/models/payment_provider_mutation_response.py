from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class PaymentProviderMutationResponse:
    """Payment provider mutation response schema exposed by Cloud Router."""
    provider: Dict[str, str]
