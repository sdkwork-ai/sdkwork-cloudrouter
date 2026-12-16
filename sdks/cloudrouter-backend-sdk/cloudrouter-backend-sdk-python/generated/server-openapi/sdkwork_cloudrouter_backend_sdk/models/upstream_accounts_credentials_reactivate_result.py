from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_credential_item_response import UpstreamAccountCredentialItemResponse


@dataclass
class UpstreamAccountsCredentialsReactivateResult:
    """Upstream accounts credentials reactivate result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
