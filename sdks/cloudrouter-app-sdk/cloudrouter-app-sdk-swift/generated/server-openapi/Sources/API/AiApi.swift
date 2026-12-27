import Foundation

public class AiApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// List dashboard overview
    public func dashboardOverviewRetrieve(timeRange: String? = nil, startTime: String? = nil, endTime: String? = nil) async throws -> DashboardOverviewRetrieveResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "time_range", value: timeRange, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "start_time", value: startTime, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "end_time", value: endTime, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/dashboard/overview"), query), responseType: DashboardOverviewRetrieveResult.self)
    }

    /// List traces
    public func gatewayTracesList(cursor: String? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> GatewayTracesListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "cursor", value: cursor, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/gateway/traces"), query), responseType: GatewayTracesListResult.self)
    }

    /// List official pricing rates
    public func pricingRatesList(category: String? = nil, q: String? = nil, vendorCode: String? = nil, regionCode: String? = nil, meterCode: String? = nil, currencyCode: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> PricingRatesListResult? {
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
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/pricing/rates"), query), responseType: PricingRatesListResult.self)
    }

    /// List routing account groups
    public func routingAccountGroupsList(page: Int? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> RoutingAccountGroupsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/account_groups"), query), responseType: RoutingAccountGroupsListResult.self)
    }

    /// List routing API keys
    public func routingApiKeysList(page: Int? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> RoutingApiKeysListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/api_keys"), query), responseType: RoutingApiKeysListResult.self)
    }

    /// List model group catalog
    public func routingModelGroupCatalogRetrieve(modality: String? = nil, vendorCode: String? = nil) async throws -> RoutingModelGroupCatalogRetrieveResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "modality", value: modality, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "vendor_code", value: vendorCode, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/model_group_catalog"), query), responseType: RoutingModelGroupCatalogRetrieveResult.self)
    }

    /// List model group defaults
    public func routingModelGroupDefaultsRetrieve() async throws -> RoutingModelGroupDefaultsRetrieveResult? {
        return try await client.get(ApiPaths.appPath("/ai/routing/model_group_defaults"), responseType: RoutingModelGroupDefaultsRetrieveResult.self)
    }

    /// Set model group default
    public func routingModelGroupDefaultsUpdate(body: AppRoutingModelGroupDefaultRequest) async throws -> RoutingModelGroupDefaultsUpdateResult? {
        return try await client.put(ApiPaths.appPath("/ai/routing/model_group_defaults"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: RoutingModelGroupDefaultsUpdateResult.self)
    }

    /// List model groups
    public func routingModelGroupsRetrieve(model: String) async throws -> RoutingModelGroupsRetrieveResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "model", value: model, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/model_groups"), query), responseType: RoutingModelGroupsRetrieveResult.self)
    }

    /// List routing request traces
    public func routingRequestTracesList(cursor: String? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> RoutingRequestTracesListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "cursor", value: cursor, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/request_traces"), query), responseType: RoutingRequestTracesListResult.self)
    }

    /// List routing usage
    public func routingUsageRetrieve() async throws -> RoutingUsageRetrieveResult? {
        return try await client.get(ApiPaths.appPath("/ai/routing/usage"), responseType: RoutingUsageRetrieveResult.self)
    }

    /// List settlements dashboard
    public func settlementsDashboardRetrieve(year: String? = nil) async throws -> SettlementsDashboardRetrieveResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "year", value: year, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/settlements/dashboard"), query), responseType: SettlementsDashboardRetrieveResult.self)
    }

    /// List logs
    public func usageLogsList(cursor: String? = nil, pageSize: Int? = nil, q: String? = nil, status: String? = nil, startTime: String? = nil, endTime: String? = nil, membershipSeatAssignmentId: String? = nil) async throws -> UsageLogsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "cursor", value: cursor, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "status", value: status, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "start_time", value: startTime, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "end_time", value: endTime, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "membership_seat_assignment_id", value: membershipSeatAssignmentId, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/usage/logs"), query), responseType: UsageLogsListResult.self)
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
