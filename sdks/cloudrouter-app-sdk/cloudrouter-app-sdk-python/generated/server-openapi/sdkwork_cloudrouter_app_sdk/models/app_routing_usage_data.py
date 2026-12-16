from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AppRoutingUsageData:
    """App routing usage data schema exposed by Cloud Router."""
    latency: str
    requests: str
    time: str
