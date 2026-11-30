from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_credential_secret import UpstreamAccountCredentialSecret


@dataclass
class UpstreamAccountCredentialSecretItemResponse:
    """Upstream account credential secret item response schema exposed by Cloud Router."""
    item: UpstreamAccountCredentialSecret
