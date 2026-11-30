import 'package:sdkwork_common_flutter/sdkwork_common_flutter.dart';
import 'src/http/client.dart';
import 'src/api/ai.dart';
import 'src/api/billing.dart';
import 'src/api/datacenter.dart';
import 'src/api/mcp.dart';
import 'src/api/memory.dart';
import 'src/api/payments.dart';
import 'src/api/pricing.dart';
import 'src/api/recharges.dart';
import 'src/api/storage.dart';
import 'src/api/system.dart';

class SdkworkBackendClient {
  final HttpClient _httpClient;

  late final AiApi ai;
  late final BillingApi billing;
  late final DatacenterApi datacenter;
  late final McpApi mcp;
  late final MemoryApi memory;
  late final PaymentsApi payments;
  late final PricingApi pricing;
  late final RechargesApi recharges;
  late final StorageApi storage;
  late final SystemApi system;

  SdkworkBackendClient({
    required SdkConfig config,
  }) : _httpClient = HttpClient(config: config) {
    ai = AiApi(_httpClient);
    billing = BillingApi(_httpClient);
    datacenter = DatacenterApi(_httpClient);
    mcp = McpApi(_httpClient);
    memory = MemoryApi(_httpClient);
    payments = PaymentsApi(_httpClient);
    pricing = PricingApi(_httpClient);
    recharges = RechargesApi(_httpClient);
    storage = StorageApi(_httpClient);
    system = SystemApi(_httpClient);
  }

  factory SdkworkBackendClient.withBaseUrl({
    required String baseUrl,
    String? authToken,
    String? accessToken,
    Map<String, String>? headers,
    int timeout = 30000,
  }) {
    return SdkworkBackendClient(
      config: SdkConfig(
        baseUrl: baseUrl,
        timeout: timeout,
        headers: headers ?? const {},
        authToken: authToken,
        accessToken: accessToken,
      ),
    );
  }

  void setAuthToken(String token) {
    _httpClient.setAuthToken(token);
  }

  void setAccessToken(String token) {
    _httpClient.setAccessToken(token);
  }

  void setHeader(String key, String value) {
    _httpClient.setHeader(key, value);
  }
}
