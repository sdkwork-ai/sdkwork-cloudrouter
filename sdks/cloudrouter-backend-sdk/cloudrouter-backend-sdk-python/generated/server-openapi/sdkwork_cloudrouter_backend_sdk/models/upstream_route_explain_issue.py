from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamRouteExplainIssue:
    """Upstream route explain issue schema exposed by Cloud Router."""
    code: str
    message: str
    severity: str
