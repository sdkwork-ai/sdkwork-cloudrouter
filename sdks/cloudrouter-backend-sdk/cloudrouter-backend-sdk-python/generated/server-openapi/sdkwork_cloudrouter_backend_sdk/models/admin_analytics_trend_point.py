from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminAnalyticsTrendPoint:
    """Admin analytics trend point schema exposed by Cloud Router."""
    points: str
    requests: str
    time: str
    tokens: str
    users: str
