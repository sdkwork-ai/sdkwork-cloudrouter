from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DashboardModalityDistribution:
    """Dashboard modality distribution schema exposed by Cloud Router."""
    modality: str
    requests: str
