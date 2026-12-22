from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import MinimaxTextToSpeechRequest, MinimaxTextToSpeechResponse

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class T2aV2Api:
    """t2a_v2 API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_t2a_v(self, body: MinimaxTextToSpeechRequest) -> MinimaxTextToSpeechResponse:
        """MiniMax speech synthesis"""
        return self._client.post(f"/v1/t2a_v2", json=body)
