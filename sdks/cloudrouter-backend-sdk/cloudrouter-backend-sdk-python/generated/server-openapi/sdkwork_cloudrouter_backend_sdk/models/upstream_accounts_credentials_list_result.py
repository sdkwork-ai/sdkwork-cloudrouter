from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_credential_list_response import UpstreamAccountCredentialListResponse


@dataclass
class UpstreamAccountsCredentialsListResult:
    """Upstream accounts credentials list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
