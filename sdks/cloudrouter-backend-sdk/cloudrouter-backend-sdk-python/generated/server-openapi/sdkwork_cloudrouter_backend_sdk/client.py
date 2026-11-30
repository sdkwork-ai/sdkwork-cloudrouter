from .http_client import HttpClient, SdkConfig
from .api.ai import AiApi
from .api.billing import BillingApi
from .api.datacenter import DatacenterApi
from .api.mcp import McpApi
from .api.memory import MemoryApi
from .api.payments import PaymentsApi
from .api.pricing import PricingApi
from .api.recharges import RechargesApi
from .api.storage import StorageApi
from .api.system import SystemApi


class SdkworkBackendClient:
    """cloudrouter-backend-sdk SDK Client."""

    def __init__(self, config: SdkConfig):
        self._client = HttpClient(config)
        self.ai: AiApi
        self.billing: BillingApi
        self.datacenter: DatacenterApi
        self.mcp: McpApi
        self.memory: MemoryApi
        self.payments: PaymentsApi
        self.pricing: PricingApi
        self.recharges: RechargesApi
        self.storage: StorageApi
        self.system: SystemApi

        # Initialize API modules
        self.ai = AiApi(self._client)
        self.billing = BillingApi(self._client)
        self.datacenter = DatacenterApi(self._client)
        self.mcp = McpApi(self._client)
        self.memory = MemoryApi(self._client)
        self.payments = PaymentsApi(self._client)
        self.pricing = PricingApi(self._client)
        self.recharges = RechargesApi(self._client)
        self.storage = StorageApi(self._client)
        self.system = SystemApi(self._client)
    def set_auth_token(self, token: str) -> 'SdkworkBackendClient':
        """Set auth token for authentication."""
        self._client.set_auth_token(token)
        return self

    def set_access_token(self, token: str) -> 'SdkworkBackendClient':
        """Set access token for authentication."""
        self._client.set_access_token(token)
        return self

    def set_header(self, key: str, value: str) -> 'SdkworkBackendClient':
        """Set custom header."""
        self._client.set_header(key, value)
        return self

    @property
    def http(self) -> HttpClient:
        """Get the underlying HTTP client."""
        return self._client


def create_client(config: SdkConfig) -> SdkworkBackendClient:
    """Create a new SDK client instance."""
    return SdkworkBackendClient(config)
