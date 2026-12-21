from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import OpenAiDeepSeekWebFetchRequest, OpenAiDeepSeekWebSearchRequest

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class ToolApi:
    """tool API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_fetch(self, body: OpenAiDeepSeekWebFetchRequest) -> bytes:
        """Fetch a web page"""
        return self._client.request_bytes('POST', f"/v1/tools/fetch", json=body)

    def search(self, body: OpenAiDeepSeekWebSearchRequest) -> bytes:
        """Search the web"""
        return self._client.request_bytes('POST', f"/v1/tools/search", json=body)
