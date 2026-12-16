from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .media_resource import MediaResource


@dataclass
class SettlementChartPoint:
    """Settlement chart point schema exposed by Cloud Router."""
    audio: MediaResource
    day: str
    image: MediaResource
    music: MediaResource
    text: str
    video: MediaResource
