from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminAnalyticsSummary:
    """Admin analytics summary schema exposed by Cloud Router."""
    active_models: str
    active_users: str
    average_points_per_request: str
    average_tokens_per_request: str
    error_rate: str
    failed_requests: str
    successful_requests: str
    total_points: str
    total_requests: str
    total_tokens: str
    total_users: str
    upstream_cost: str
