import 'package:sdkwork_common_flutter/sdkwork_common_flutter.dart';
import 'src/http/client.dart';
import 'src/api/ai.dart';
import 'src/api/billing.dart';
import 'src/api/system.dart';
import 'src/api/payments.dart';
import 'src/api/pricing.dart';
import 'src/api/recharges.dart';
import 'src/api/storage.dart';

class SdkworkBackendClient {
  final HttpClient _httpClient;

  late final AiApi ai;
  late final BillingApi billing;
  late final SystemApi system;
  late final PaymentsApi payments;
  late final PricingApi pricing;
  late final RechargesApi recharges;
  late final StorageApi storage;

  SdkworkBackendClient({
    required SdkConfig config,
  }) : _httpClient = HttpClient(config: config) {
    ai = AiApi(_httpClient);
    billing = BillingApi(_httpClient);
    system = SystemApi(_httpClient);
    payments = PaymentsApi(_httpClient);
    pricing = PricingApi(_httpClient);
    recharges = RechargesApi(_httpClient);
    storage = StorageApi(_httpClient);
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
