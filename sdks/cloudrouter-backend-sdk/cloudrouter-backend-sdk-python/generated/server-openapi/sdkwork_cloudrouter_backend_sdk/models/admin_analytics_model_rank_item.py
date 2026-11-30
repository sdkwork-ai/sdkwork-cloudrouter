from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminAnalyticsModelRankItem:
    """Admin analytics model rank item schema exposed by Cloud Router."""
    average_tokens_per_request: str
    catalog_key: str
    error_rate: str
    modality: str
    model: str
    points: str
    rank: int
    request_count: str
    total_tokens: str
    upstream_cost: str
    user_count: str
    vendor: str
