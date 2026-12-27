from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_credential_secret_item_response import UpstreamAccountCredentialSecretItemResponse


@dataclass
class UpstreamAccountsCredentialsSecretsRetrieveResult:
    """Upstream accounts credentials secrets retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
