import 'dart:convert';
import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class PricingApi {
  final HttpClient _client;

  PricingApi(this._client);

  /// List pricing default regions
  Future<DefaultRegionsListResult?> defaultRegionsList([String? q, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/default_regions'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : DefaultRegionsListResult.fromJson(map);
    })();
  }

  /// Create pricing default region
  Future<DefaultRegionsCreateResult?> defaultRegionsCreate(PricingDefaultRegionCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/pricing/default_regions'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : DefaultRegionsCreateResult.fromJson(map);
    })();
  }

  /// Delete pricing default region
  Future<void> defaultRegionsDelete(String defaultRegionId) async {
    await _client.delete(ApiPaths.backendPath('/pricing/default_regions/${serializePathParameter(defaultRegionId, const PathParameterSpec('defaultRegionId', 'simple', false))}'));
  }

  /// Update pricing default region
  Future<DefaultRegionsUpdateResult?> defaultRegionsUpdate(String defaultRegionId, PricingDefaultRegionCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/pricing/default_regions/${serializePathParameter(defaultRegionId, const PathParameterSpec('defaultRegionId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : DefaultRegionsUpdateResult.fromJson(map);
    })();
  }

  /// List admin official pricing products
  Future<OfficialProductsListResult?> officialProductsList([String? category, String? q, List<String>? vendorCodes, String? regionCode, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('category', category, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('vendor_codes', vendorCodes, 'form', false, false, null),
      QueryParameterSpec('region_code', regionCode, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/official_products'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : OfficialProductsListResult.fromJson(map);
    })();
  }

  /// List admin official pricing rates
  Future<OfficialRatesListResult?> officialRatesList([String? category, String? q, String? vendorCode, String? regionCode, String? meterCode, String? currencyCode, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('category', category, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('vendor_code', vendorCode, 'form', true, false, null),
      QueryParameterSpec('region_code', regionCode, 'form', true, false, null),
      QueryParameterSpec('meter_code', meterCode, 'form', true, false, null),
      QueryParameterSpec('currency_code', currencyCode, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/official_rates'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : OfficialRatesListResult.fromJson(map);
    })();
  }

  /// Refresh admin official pricing rates
  Future<OfficialRatesRefreshResult?> officialRatesRefresh() async {
    final response = await _client.post(ApiPaths.backendPath('/pricing/official_refresh'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : OfficialRatesRefreshResult.fromJson(map);
    })();
  }

  /// List pricing plans
  Future<PlansListResult?> plansList([String? q, String? basePriceSide, String? status, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('base_price_side', basePriceSide, 'form', true, false, null),
      QueryParameterSpec('status', status, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/plans'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PlansListResult.fromJson(map);
    })();
  }

  /// Create pricing plan
  Future<PlansCreateResult?> plansCreate(PricingPlanCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/pricing/plans'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PlansCreateResult.fromJson(map);
    })();
  }

  /// List pricing plan
  Future<PlansRetrieveResult?> plansRetrieve(String planId) async {
    final response = await _client.get(ApiPaths.backendPath('/pricing/plans/${serializePathParameter(planId, const PathParameterSpec('planId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PlansRetrieveResult.fromJson(map);
    })();
  }

  /// Update pricing plan
  Future<PlansUpdateResult?> plansUpdate(String planId, PricingPlanUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/pricing/plans/${serializePathParameter(planId, const PathParameterSpec('planId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PlansUpdateResult.fromJson(map);
    })();
  }

  /// Resolve price setting
  Future<PriceSettingsRetrieveResult?> priceSettingsRetrieve(String officialRateCode, [String? regionCode, String? pricingPlanId, String? occurredAt]) async {
    final query = buildQueryString([
      QueryParameterSpec('official_rate_code', officialRateCode, 'form', true, false, null),
      QueryParameterSpec('region_code', regionCode, 'form', true, false, null),
      QueryParameterSpec('pricing_plan_id', pricingPlanId, 'form', true, false, null),
      QueryParameterSpec('occurred_at', occurredAt, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/price_settings/resolve'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PriceSettingsRetrieveResult.fromJson(map);
    })();
  }

  /// Upsert price setting
  Future<PriceSettingsUpsertResult?> priceSettingsUpsert(PriceSettingUpsertRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/pricing/price_settings/upsert'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PriceSettingsUpsertResult.fromJson(map);
    })();
  }

  /// List pricing rate cards
  Future<RateCardsListResult?> rateCardsList([String? subjectType, String? pricingPlanId, String? status, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('subject_type', subjectType, 'form', true, false, null),
      QueryParameterSpec('pricing_plan_id', pricingPlanId, 'form', true, false, null),
      QueryParameterSpec('status', status, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/rate_cards'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateCardsListResult.fromJson(map);
    })();
  }

  /// Create pricing rate card
  Future<RateCardsCreateResult?> rateCardsCreate(RateCardCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/pricing/rate_cards'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateCardsCreateResult.fromJson(map);
    })();
  }

  /// Delete pricing rate card
  Future<void> rateCardsDelete(String rateCardId) async {
    await _client.delete(ApiPaths.backendPath('/pricing/rate_cards/${serializePathParameter(rateCardId, const PathParameterSpec('rateCardId', 'simple', false))}'));
  }

  /// Update pricing rate card
  Future<RateCardsUpdateResult?> rateCardsUpdate(String rateCardId, RateCardUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/pricing/rate_cards/${serializePathParameter(rateCardId, const PathParameterSpec('rateCardId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateCardsUpdateResult.fromJson(map);
    })();
  }

  /// List pricing rules
  Future<RulesListResult?> rulesList([String? q, String? pricingPlanId, String? status, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('pricing_plan_id', pricingPlanId, 'form', true, false, null),
      QueryParameterSpec('status', status, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/pricing/rules'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RulesListResult.fromJson(map);
    })();
  }

  /// Create pricing rule
  Future<RulesCreateResult?> rulesCreate(PricingRuleCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/pricing/rules'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RulesCreateResult.fromJson(map);
    })();
  }

  /// Delete pricing rule
  Future<void> rulesDelete(String ruleId) async {
    await _client.delete(ApiPaths.backendPath('/pricing/rules/${serializePathParameter(ruleId, const PathParameterSpec('ruleId', 'simple', false))}'));
  }

  /// Update pricing rule
  Future<RulesUpdateResult?> rulesUpdate(String ruleId, PricingRuleUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/pricing/rules/${serializePathParameter(ruleId, const PathParameterSpec('ruleId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RulesUpdateResult.fromJson(map);
    })();
  }
}

class PathParameterSpec {
  final String name;
  final String style;
  final bool explode;

  const PathParameterSpec(this.name, this.style, this.explode);
}

String serializePathParameter(dynamic value, PathParameterSpec spec) {
  if (value == null) return '';
  final style = spec.style.trim().isEmpty ? 'simple' : spec.style;
  if (value is Iterable) {
    return serializePathArray(spec.name, value, style, spec.explode);
  }
  if (value is Map) {
    return serializePathObject(spec.name, value, style, spec.explode);
  }
  return pathPrimitivePrefix(spec.name, style) + Uri.encodeComponent(value.toString());
}

String serializePathArray(String name, Iterable values, String style, bool explode) {
  final serialized = values.where((item) => item != null).map((item) => Uri.encodeComponent(item.toString())).toList();
  if (serialized.isEmpty) return pathPrefix(name, style);
  if (style == 'matrix') {
    if (explode) {
      return serialized.map((item) => ';$name=$item').join();
    }
    return ';$name=${serialized.join(',')}';
  }
  final separator = explode ? '.' : ',';
  return pathPrefix(name, style) + serialized.join(separator);
}

String serializePathObject(String name, Map values, String style, bool explode) {
  final entries = <String>[];
  final exploded = <String>[];
  values.forEach((key, value) {
    if (value == null) return;
    final escapedKey = Uri.encodeComponent(key.toString());
    final escapedValue = Uri.encodeComponent(value.toString());
    if (explode) {
      if (style == 'matrix') {
        exploded.add(';$escapedKey=$escapedValue');
      } else {
        exploded.add('$escapedKey=$escapedValue');
      }
    } else {
      entries.add(escapedKey);
      entries.add(escapedValue);
    }
  });
  if (style == 'matrix') {
    if (explode) return exploded.join();
    return ';$name=${entries.join(',')}';
  }
  if (explode) {
    final separator = style == 'label' ? '.' : ',';
    return pathPrefix(name, style) + exploded.join(separator);
  }
  return pathPrefix(name, style) + entries.join(',');
}

String pathPrefix(String name, String style) {
  if (style == 'label') return '.';
  if (style == 'matrix') return ';$name';
  return '';
}

String pathPrimitivePrefix(String name, String style) {
  return style == 'matrix' ? ';$name=' : pathPrefix(name, style);
}
class QueryParameterSpec {
  final String name;
  final dynamic value;
  final String style;
  final bool explode;
  final bool allowReserved;
  final String? contentType;

  const QueryParameterSpec(
    this.name,
    this.value,
    this.style,
    this.explode,
    this.allowReserved,
    this.contentType,
  );
}

String buildQueryString(List<QueryParameterSpec> parameters) {
  final pairs = <String>[];
  for (final parameter in parameters) {
    appendSerializedParameter(pairs, parameter);
  }
  return pairs.join('&');
}

void appendSerializedParameter(List<String> pairs, QueryParameterSpec parameter) {
  final value = parameter.value;
  if (value == null) return;

  final contentType = parameter.contentType;
  if (contentType != null && contentType.trim().isNotEmpty) {
    pairs.add('${urlEncode(parameter.name)}=${encodeQueryValue(jsonEncode(value), parameter.allowReserved)}');
    return;
  }

  final style = parameter.style.trim().isEmpty ? 'form' : parameter.style;
  if (style == 'deepObject' && value is Map) {
    appendDeepObjectParameter(pairs, parameter.name, value, parameter.allowReserved);
    return;
  }
  if (value is Iterable) {
    appendArrayParameter(pairs, parameter.name, value, style, parameter.explode, parameter.allowReserved);
    return;
  }
  if (value is Map) {
    appendObjectParameter(pairs, parameter.name, value, style, parameter.explode, parameter.allowReserved);
    return;
  }
  pairs.add('${urlEncode(parameter.name)}=${encodeQueryValue(value.toString(), parameter.allowReserved)}');
}

void appendArrayParameter(
  List<String> pairs,
  String name,
  Iterable values,
  String style,
  bool explode,
  bool allowReserved,
) {
  final serialized = values.where((item) => item != null).map((item) => item.toString()).toList();
  if (serialized.isEmpty) return;
  if (style == 'form' && explode) {
    for (final item in serialized) {
      pairs.add('${urlEncode(name)}=${encodeQueryValue(item, allowReserved)}');
    }
    return;
  }
  pairs.add('${urlEncode(name)}=${encodeQueryValue(serialized.join(','), allowReserved)}');
}

void appendObjectParameter(
  List<String> pairs,
  String name,
  Map values,
  String style,
  bool explode,
  bool allowReserved,
) {
  final serialized = <String>[];
  values.forEach((key, value) {
    if (value == null) return;
    if (style == 'form' && explode) {
      pairs.add('${urlEncode(key.toString())}=${encodeQueryValue(value.toString(), allowReserved)}');
      return;
    }
    serialized.add(key.toString());
    serialized.add(value.toString());
  });
  if (serialized.isNotEmpty) {
    pairs.add('${urlEncode(name)}=${encodeQueryValue(serialized.join(','), allowReserved)}');
  }
}

void appendDeepObjectParameter(List<String> pairs, String name, Map values, bool allowReserved) {
  values.forEach((key, value) {
    if (value != null) {
      pairs.add('${urlEncode('$name[$key]')}=${encodeQueryValue(value.toString(), allowReserved)}');
    }
  });
}

String encodeQueryValue(String value, bool allowReserved) {
  var encoded = urlEncode(value);
  if (!allowReserved) return encoded;
  const replacements = <String, String>{
    '%3A': ':',
    '%2F': '/',
    '%3F': '?',
    '%23': '#',
    '%5B': '[',
    '%5D': ']',
    '%40': '@',
    '%21': '!',
    '%24': r'$',
    '%26': '&',
    '%27': "'",
    '%28': '(',
    '%29': ')',
    '%2A': '*',
    '%2B': '+',
    '%2C': ',',
    '%3B': ';',
    '%3D': '=',
  };
  replacements.forEach((escaped, reserved) {
    encoded = encoded.replaceAll(escaped, reserved);
  });
  return encoded;
}

String urlEncode(String value) => Uri.encodeQueryComponent(value);
