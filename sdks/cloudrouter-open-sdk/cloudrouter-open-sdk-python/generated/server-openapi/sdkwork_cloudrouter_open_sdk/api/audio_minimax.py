from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import MinimaxTextToSpeechRequest

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class AudioMinimaxApi:
    """audio_minimax API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_v1_t2a_v(self, body: MinimaxTextToSpeechRequest) -> bytes:
        """MiniMax speech synthesis"""
        return self._client.request_bytes('POST', f"/minimax/v1/t2a_v2", json=body)
