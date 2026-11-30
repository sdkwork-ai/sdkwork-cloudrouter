import Foundation

public class PricingApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// List pricing default regions
    public func defaultRegionsList(q: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> DefaultRegionsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/default_regions"), query), responseType: DefaultRegionsListResult.self)
    }

    /// Create pricing default region
    public func defaultRegionsCreate(body: PricingDefaultRegionCreateRequest) async throws -> DefaultRegionsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/pricing/default_regions"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: DefaultRegionsCreateResult.self)
    }

    /// Delete pricing default region
    public func defaultRegionsDelete(defaultRegionId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/pricing/default_regions/\(serializePathParameter(defaultRegionId, PathParameterSpec(name: "defaultRegionId", style: "simple", explode: false)))"))
    }

    /// Update pricing default region
    public func defaultRegionsUpdate(defaultRegionId: String, body: PricingDefaultRegionCreateRequest) async throws -> DefaultRegionsUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/pricing/default_regions/\(serializePathParameter(defaultRegionId, PathParameterSpec(name: "defaultRegionId", style: "simple", explode: false)))"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: DefaultRegionsUpdateResult.self)
    }

    /// List admin official pricing products
    public func officialProductsList(category: String? = nil, q: String? = nil, vendorCodes: [String]? = nil, regionCode: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> OfficialProductsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "category", value: category, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "vendor_codes", value: vendorCodes, style: "form", explode: false, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "region_code", value: regionCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/official_products"), query), responseType: OfficialProductsListResult.self)
    }

    /// List admin official pricing rates
    public func officialRatesList(category: String? = nil, q: String? = nil, vendorCode: String? = nil, regionCode: String? = nil, meterCode: String? = nil, currencyCode: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> OfficialRatesListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "category", value: category, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "vendor_code", value: vendorCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "region_code", value: regionCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "meter_code", value: meterCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "currency_code", value: currencyCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/official_rates"), query), responseType: OfficialRatesListResult.self)
    }

    /// Refresh admin official pricing rates
    public func officialRatesRefresh() async throws -> OfficialRatesRefreshResult? {
        return try await client.post(ApiPaths.backendPath("/pricing/official_refresh"), body: nil, responseType: OfficialRatesRefreshResult.self)
    }

    /// List pricing plans
    public func plansList(q: String? = nil, basePriceSide: String? = nil, status: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> PlansListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "base_price_side", value: basePriceSide, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "status", value: status, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/plans"), query), responseType: PlansListResult.self)
    }

    /// Create pricing plan
    public func plansCreate(body: PricingPlanCreateRequest) async throws -> PlansCreateResult? {
        return try await client.post(ApiPaths.backendPath("/pricing/plans"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: PlansCreateResult.self)
    }

    /// List pricing plan
    public func plansRetrieve(planId: String) async throws -> PlansRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/pricing/plans/\(serializePathParameter(planId, PathParameterSpec(name: "planId", style: "simple", explode: false)))"), responseType: PlansRetrieveResult.self)
    }

    /// Update pricing plan
    public func plansUpdate(planId: String, body: PricingPlanUpdateRequest) async throws -> PlansUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/pricing/plans/\(serializePathParameter(planId, PathParameterSpec(name: "planId", style: "simple", explode: false)))"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: PlansUpdateResult.self)
    }

    /// Resolve price setting
    public func priceSettingsRetrieve(officialRateCode: String, regionCode: String? = nil, pricingPlanId: String? = nil, occurredAt: String? = nil) async throws -> PriceSettingsRetrieveResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "official_rate_code", value: officialRateCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "region_code", value: regionCode, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "pricing_plan_id", value: pricingPlanId, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "occurred_at", value: occurredAt, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/price_settings/resolve"), query), responseType: PriceSettingsRetrieveResult.self)
    }

    /// Upsert price setting
    public func priceSettingsUpsert(body: PriceSettingUpsertRequest) async throws -> PriceSettingsUpsertResult? {
        return try await client.post(ApiPaths.backendPath("/pricing/price_settings/upsert"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: PriceSettingsUpsertResult.self)
    }

    /// List pricing rate cards
    public func rateCardsList(subjectType: String? = nil, pricingPlanId: String? = nil, status: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> RateCardsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "subject_type", value: subjectType, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "pricing_plan_id", value: pricingPlanId, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "status", value: status, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/rate_cards"), query), responseType: RateCardsListResult.self)
    }

    /// Create pricing rate card
    public func rateCardsCreate(body: RateCardCreateRequest) async throws -> RateCardsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/pricing/rate_cards"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: RateCardsCreateResult.self)
    }

    /// Delete pricing rate card
    public func rateCardsDelete(rateCardId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/pricing/rate_cards/\(serializePathParameter(rateCardId, PathParameterSpec(name: "rateCardId", style: "simple", explode: false)))"))
    }

    /// Update pricing rate card
    public func rateCardsUpdate(rateCardId: String, body: RateCardUpdateRequest) async throws -> RateCardsUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/pricing/rate_cards/\(serializePathParameter(rateCardId, PathParameterSpec(name: "rateCardId", style: "simple", explode: false)))"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: RateCardsUpdateResult.self)
    }

    /// List pricing rules
    public func rulesList(q: String? = nil, pricingPlanId: String? = nil, status: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> RulesListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "pricing_plan_id", value: pricingPlanId, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "status", value: status, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/rules"), query), responseType: RulesListResult.self)
    }

    /// Create pricing rule
    public func rulesCreate(body: PricingRuleCreateRequest) async throws -> RulesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/pricing/rules"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: RulesCreateResult.self)
    }

    /// Delete pricing rule
    public func rulesDelete(ruleId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/pricing/rules/\(serializePathParameter(ruleId, PathParameterSpec(name: "ruleId", style: "simple", explode: false)))"))
    }

    /// Update pricing rule
    public func rulesUpdate(ruleId: String, body: PricingRuleUpdateRequest) async throws -> RulesUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/pricing/rules/\(serializePathParameter(ruleId, PathParameterSpec(name: "ruleId", style: "simple", explode: false)))"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: RulesUpdateResult.self)
    }

    private struct PathParameterSpec {
        let name: String
        let style: String
        let explode: Bool
    }

    private func serializePathParameter(_ value: Any?, _ spec: PathParameterSpec) -> String {
        guard let value else { return "" }
        let style = spec.style.isEmpty ? "simple" : spec.style
        if let array = value as? [Any] {
            return serializePathArray(spec.name, array, style, spec.explode)
        }
        if let object = value as? [String: Any] {
            return serializePathObject(spec.name, object, style, spec.explode)
        }
        return pathPrimitivePrefix(spec.name, style) + pathEncode(String(describing: value))
    }

    private func serializePathArray(_ name: String, _ values: [Any], _ style: String, _ explode: Bool) -> String {
        let serialized = values.map { pathEncode(String(describing: $0)) }
        if serialized.isEmpty { return pathPrefix(name, style) }
        if style == "matrix" {
            if explode {
                return serialized.map { ";\(name)=\($0)" }.joined()
            }
            return ";\(name)=" + serialized.joined(separator: ",")
        }
        let separator = explode ? "." : ","
        return pathPrefix(name, style) + serialized.joined(separator: separator)
    }

    private func serializePathObject(_ name: String, _ values: [String: Any], _ style: String, _ explode: Bool) -> String {
        var entries: [String] = []
        var exploded: [String] = []
        for (key, value) in values {
            let escapedKey = pathEncode(key)
            let escapedValue = pathEncode(String(describing: value))
            if explode {
                if style == "matrix" {
                    exploded.append(";\(escapedKey)=\(escapedValue)")
                } else {
                    exploded.append("\(escapedKey)=\(escapedValue)")
                }
            } else {
                entries.append(escapedKey)
                entries.append(escapedValue)
            }
        }
        if style == "matrix" {
            if explode {
                return exploded.joined()
            }
            return ";\(name)=" + entries.joined(separator: ",")
        }
        if explode {
            let separator = style == "label" ? "." : ","
            return pathPrefix(name, style) + exploded.joined(separator: separator)
        }
        return pathPrefix(name, style) + entries.joined(separator: ",")
    }

    private func pathPrefix(_ name: String, _ style: String) -> String {
        if style == "label" { return "." }
        if style == "matrix" { return ";\(name)" }
        return ""
    }

    private func pathPrimitivePrefix(_ name: String, _ style: String) -> String {
        style == "matrix" ? ";\(name)=" : pathPrefix(name, style)
    }

    private func pathEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? value
    }

    private struct QueryParameterSpec {
        let name: String
        let value: Any?
        let style: String
        let explode: Bool
        let allowReserved: Bool
        let contentType: String?
    }

    private func buildQueryString(_ parameters: [QueryParameterSpec]) -> String {
        var pairs: [String] = []
        for parameter in parameters {
            appendSerializedParameter(&pairs, parameter)
        }
        return pairs.joined(separator: "&")
    }

    private func appendSerializedParameter(_ pairs: inout [String], _ parameter: QueryParameterSpec) {
        guard let value = parameter.value else { return }
        if let contentType = parameter.contentType, !contentType.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let data = (try? JSONSerialization.data(withJSONObject: value, options: [])) ?? Data(String(describing: value).utf8)
            let json = String(data: data, encoding: .utf8) ?? String(describing: value)
            pairs.append("\(urlEncode(parameter.name))=\(encodeQueryValue(json, allowReserved: parameter.allowReserved))")
            return
        }

        let style = parameter.style.isEmpty ? "form" : parameter.style
        if style == "deepObject", let object = value as? [String: Any] {
            appendDeepObjectParameter(&pairs, name: parameter.name, values: object, allowReserved: parameter.allowReserved)
        } else if let array = value as? [Any] {
            appendArrayParameter(&pairs, name: parameter.name, values: array, style: style, explode: parameter.explode, allowReserved: parameter.allowReserved)
        } else if let object = value as? [String: Any] {
            appendObjectParameter(&pairs, name: parameter.name, values: object, style: style, explode: parameter.explode, allowReserved: parameter.allowReserved)
        } else {
            pairs.append("\(urlEncode(parameter.name))=\(encodeQueryValue(String(describing: value), allowReserved: parameter.allowReserved))")
        }
    }

    private func appendArrayParameter(
        _ pairs: inout [String],
        name: String,
        values: [Any],
        style: String,
        explode: Bool,
        allowReserved: Bool
    ) {
        let serialized = values.map { String(describing: $0) }
        guard !serialized.isEmpty else { return }
        if style == "form" && explode {
            for item in serialized {
                pairs.append("\(urlEncode(name))=\(encodeQueryValue(item, allowReserved: allowReserved))")
            }
            return
        }
        pairs.append("\(urlEncode(name))=\(encodeQueryValue(serialized.joined(separator: ","), allowReserved: allowReserved))")
    }

    private func appendObjectParameter(
        _ pairs: inout [String],
        name: String,
        values: [String: Any],
        style: String,
        explode: Bool,
        allowReserved: Bool
    ) {
        var serialized: [String] = []
        for (key, value) in values {
            if style == "form" && explode {
                pairs.append("\(urlEncode(key))=\(encodeQueryValue(String(describing: value), allowReserved: allowReserved))")
            } else {
                serialized.append(key)
                serialized.append(String(describing: value))
            }
        }
        if !serialized.isEmpty {
            pairs.append("\(urlEncode(name))=\(encodeQueryValue(serialized.joined(separator: ","), allowReserved: allowReserved))")
        }
    }

    private func appendDeepObjectParameter(_ pairs: inout [String], name: String, values: [String: Any], allowReserved: Bool) {
        for (key, value) in values {
            pairs.append("\(urlEncode("\(name)[\(key)]"))=\(encodeQueryValue(String(describing: value), allowReserved: allowReserved))")
        }
    }

    private func encodeQueryValue(_ value: String, allowReserved: Bool) -> String {
        var encoded = urlEncode(value)
        if !allowReserved { return encoded }
        [
            "%3A": ":", "%2F": "/", "%3F": "?", "%23": "#",
            "%5B": "[", "%5D": "]", "%40": "@", "%21": "!",
            "%24": "$", "%26": "&", "%27": "'", "%28": "(",
            "%29": ")", "%2A": "*", "%2B": "+", "%2C": ",",
            "%3B": ";", "%3D": "=",
        ].forEach { encoded = encoded.replacingOccurrences(of: $0.key, with: $0.value) }
        return encoded
    }

    private func urlEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? value
    }

}
