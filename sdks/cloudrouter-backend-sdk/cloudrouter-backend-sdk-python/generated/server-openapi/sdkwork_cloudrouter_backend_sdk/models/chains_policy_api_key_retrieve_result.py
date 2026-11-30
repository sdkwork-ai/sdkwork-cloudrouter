from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .chain_policy_result import ChainPolicyResult


@dataclass
class ChainsPolicyApiKeyRetrieveResult:
    """Chains policy api key retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
