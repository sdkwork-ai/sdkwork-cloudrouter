from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import MinimaxVideoGenerationRequest, MinimaxVideoGenerationTask

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class VideoGenerationApi:
    """video_generation API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_video_generation(self, body: MinimaxVideoGenerationRequest) -> MinimaxVideoGenerationTask:
        """MiniMax video generation"""
        return self._client.post(f"/v1/video_generation", json=body)
