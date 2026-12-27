package api

import (
    "encoding/json"
    "fmt"
    "net/url"
    "strings"
    sdktypes "github.com/sdkwork/cloudrouter-app-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-app-sdk/http"
)

type AiApi struct {
    client *sdkhttp.Client
}

func NewAiApi(client *sdkhttp.Client) *AiApi {
    return &AiApi{client: client}
}

// List dashboard overview
func (a *AiApi) DashboardOverviewRetrieve(timeRange *string, startTime *string, endTime *string) (sdktypes.DashboardOverviewRetrieveResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "time_range", Value: func() interface{} { if timeRange == nil { return nil }; return *timeRange }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "start_time", Value: func() interface{} { if startTime == nil { return nil }; return *startTime }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "end_time", Value: func() interface{} { if endTime == nil { return nil }; return *endTime }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/dashboard/overview"), query), nil, nil)
    if err != nil {
        var zero sdktypes.DashboardOverviewRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.DashboardOverviewRetrieveResult](raw)
}

// List traces
func (a *AiApi) GatewayTracesList(cursor *string, pageSize *int, q *string) (sdktypes.GatewayTracesListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "cursor", Value: func() interface{} { if cursor == nil { return nil }; return *cursor }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/gateway/traces"), query), nil, nil)
    if err != nil {
        var zero sdktypes.GatewayTracesListResult
        return zero, err
    }
    return decodeResult[sdktypes.GatewayTracesListResult](raw)
}

// List official pricing rates
func (a *AiApi) PricingRatesList(category *string, q *string, vendorCode *string, regionCode *string, meterCode *string, currencyCode *string, page *int, pageSize *int) (sdktypes.PricingRatesListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "category", Value: func() interface{} { if category == nil { return nil }; return *category }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "vendor_code", Value: func() interface{} { if vendorCode == nil { return nil }; return *vendorCode }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "region_code", Value: func() interface{} { if regionCode == nil { return nil }; return *regionCode }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "meter_code", Value: func() interface{} { if meterCode == nil { return nil }; return *meterCode }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "currency_code", Value: func() interface{} { if currencyCode == nil { return nil }; return *currencyCode }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/pricing/rates"), query), nil, nil)
    if err != nil {
        var zero sdktypes.PricingRatesListResult
        return zero, err
    }
    return decodeResult[sdktypes.PricingRatesListResult](raw)
}

// List routing account groups
func (a *AiApi) RoutingAccountGroupsList(page *int, pageSize *int, q *string) (sdktypes.RoutingAccountGroupsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/routing/account_groups"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingAccountGroupsListResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingAccountGroupsListResult](raw)
}

// List routing API keys
func (a *AiApi) RoutingApiKeysList(page *int, pageSize *int, q *string) (sdktypes.RoutingApiKeysListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/routing/api_keys"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingApiKeysListResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingApiKeysListResult](raw)
}

// List model group catalog
func (a *AiApi) RoutingModelGroupCatalogRetrieve(modality *string, vendorCode *string) (sdktypes.RoutingModelGroupCatalogRetrieveResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "modality", Value: func() interface{} { if modality == nil { return nil }; return *modality }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "vendor_code", Value: func() interface{} { if vendorCode == nil { return nil }; return *vendorCode }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/routing/model_group_catalog"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingModelGroupCatalogRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingModelGroupCatalogRetrieveResult](raw)
}

// List model group defaults
func (a *AiApi) RoutingModelGroupDefaultsRetrieve() (sdktypes.RoutingModelGroupDefaultsRetrieveResult, error) {
    raw, err := a.client.Get(AppApiPath("/ai/routing/model_group_defaults"), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingModelGroupDefaultsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingModelGroupDefaultsRetrieveResult](raw)
}

// Set model group default
func (a *AiApi) RoutingModelGroupDefaultsUpdate(body sdktypes.AppRoutingModelGroupDefaultRequest) (sdktypes.RoutingModelGroupDefaultsUpdateResult, error) {
    raw, err := a.client.Put(AppApiPath("/ai/routing/model_group_defaults"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.RoutingModelGroupDefaultsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingModelGroupDefaultsUpdateResult](raw)
}

// List model groups
func (a *AiApi) RoutingModelGroupsRetrieve(model string) (sdktypes.RoutingModelGroupsRetrieveResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "model", Value: model, Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/routing/model_groups"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingModelGroupsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingModelGroupsRetrieveResult](raw)
}

// List routing request traces
func (a *AiApi) RoutingRequestTracesList(cursor *string, pageSize *int, q *string) (sdktypes.RoutingRequestTracesListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "cursor", Value: func() interface{} { if cursor == nil { return nil }; return *cursor }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/routing/request_traces"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingRequestTracesListResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingRequestTracesListResult](raw)
}

// List routing usage
func (a *AiApi) RoutingUsageRetrieve() (sdktypes.RoutingUsageRetrieveResult, error) {
    raw, err := a.client.Get(AppApiPath("/ai/routing/usage"), nil, nil)
    if err != nil {
        var zero sdktypes.RoutingUsageRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.RoutingUsageRetrieveResult](raw)
}

// List settlements dashboard
func (a *AiApi) SettlementsDashboardRetrieve(year *string) (sdktypes.SettlementsDashboardRetrieveResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "year", Value: func() interface{} { if year == nil { return nil }; return *year }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/settlements/dashboard"), query), nil, nil)
    if err != nil {
        var zero sdktypes.SettlementsDashboardRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.SettlementsDashboardRetrieveResult](raw)
}

// List logs
func (a *AiApi) UsageLogsList(cursor *string, pageSize *int, q *string, status *string, startTime *string, endTime *string, membershipSeatAssignmentId *string) (sdktypes.UsageLogsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "cursor", Value: func() interface{} { if cursor == nil { return nil }; return *cursor }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "status", Value: func() interface{} { if status == nil { return nil }; return *status }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "start_time", Value: func() interface{} { if startTime == nil { return nil }; return *startTime }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "end_time", Value: func() interface{} { if endTime == nil { return nil }; return *endTime }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "membership_seat_assignment_id", Value: func() interface{} { if membershipSeatAssignmentId == nil { return nil }; return *membershipSeatAssignmentId }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(AppApiPath("/ai/usage/logs"), query), nil, nil)
    if err != nil {
        var zero sdktypes.UsageLogsListResult
        return zero, err
    }
    return decodeResult[sdktypes.UsageLogsListResult](raw)
}


type QueryParameterSpec struct {
    Name          string
    Value         interface{}
    Style         string
    Explode       bool
    AllowReserved bool
    ContentType   string
}

func BuildQueryString(parameters []QueryParameterSpec) string {
    pairs := make([]string, 0)
    for _, parameter := range parameters {
        AppendSerializedParameter(&pairs, parameter)
    }
    return strings.Join(pairs, "&")
}

func AppendSerializedParameter(pairs *[]string, parameter QueryParameterSpec) {
    if parameter.Value == nil {
        return
    }

    if parameter.ContentType != "" {
        encoded, _ := json.Marshal(parameter.Value)
        *pairs = append(*pairs, url.QueryEscape(parameter.Name)+"="+EncodeQueryValue(string(encoded), parameter.AllowReserved))
        return
    }

    style := parameter.Style
    if style == "" {
        style = "form"
    }

    switch value := parameter.Value.(type) {
    case []string:
        AppendArrayParameter(pairs, parameter.Name, stringSliceToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case []int:
        AppendArrayParameter(pairs, parameter.Name, intSliceToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case []interface{}:
        AppendArrayParameter(pairs, parameter.Name, value, style, parameter.Explode, parameter.AllowReserved)
    case map[string]int:
        AppendObjectParameter(pairs, parameter.Name, intMapToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case map[string]string:
        AppendObjectParameter(pairs, parameter.Name, stringMapToInterface(value), style, parameter.Explode, parameter.AllowReserved)
    case map[string]interface{}:
        if style == "deepObject" {
            AppendDeepObjectParameter(pairs, parameter.Name, value, parameter.AllowReserved)
        } else {
            AppendObjectParameter(pairs, parameter.Name, value, style, parameter.Explode, parameter.AllowReserved)
        }
    default:
        *pairs = append(*pairs, url.QueryEscape(parameter.Name)+"="+EncodeQueryValue(fmt.Sprint(value), parameter.AllowReserved))
    }
}

func AppendArrayParameter(pairs *[]string, name string, value []interface{}, style string, explode bool, allowReserved bool) {
    values := make([]string, 0, len(value))
    for _, item := range value {
        if item != nil {
            values = append(values, fmt.Sprint(item))
        }
    }
    if len(values) == 0 {
        return
    }
    if style == "form" && explode {
        for _, item := range values {
            *pairs = append(*pairs, url.QueryEscape(name)+"="+EncodeQueryValue(item, allowReserved))
        }
        return
    }
    *pairs = append(*pairs, url.QueryEscape(name)+"="+EncodeQueryValue(strings.Join(values, ","), allowReserved))
}

func AppendObjectParameter(pairs *[]string, name string, value map[string]interface{}, style string, explode bool, allowReserved bool) {
    entries := make([]string, 0, len(value)*2)
    for key, item := range value {
        if item == nil {
            continue
        }
        if style == "form" && explode {
            *pairs = append(*pairs, url.QueryEscape(key)+"="+EncodeQueryValue(fmt.Sprint(item), allowReserved))
            continue
        }
        entries = append(entries, key, fmt.Sprint(item))
    }
    if len(entries) == 0 {
        return
    }
    if !(style == "form" && explode) {
        *pairs = append(*pairs, url.QueryEscape(name)+"="+EncodeQueryValue(strings.Join(entries, ","), allowReserved))
    }
}

func AppendDeepObjectParameter(pairs *[]string, name string, value map[string]interface{}, allowReserved bool) {
    for key, item := range value {
        if item == nil {
            continue
        }
        *pairs = append(*pairs, url.QueryEscape(fmt.Sprintf("%s[%s]", name, key))+"="+EncodeQueryValue(fmt.Sprint(item), allowReserved))
    }
}

func EncodeQueryValue(value string, allowReserved bool) string {
    encoded := url.QueryEscape(value)
    if !allowReserved {
        return encoded
    }
    replacements := map[string]string{
        "%3A": ":", "%2F": "/", "%3F": "?", "%23": "#",
        "%5B": "[", "%5D": "]", "%40": "@", "%21": "!",
        "%24": "$", "%26": "&", "%27": "'", "%28": "(",
        "%29": ")", "%2A": "*", "%2B": "+", "%2C": ",",
        "%3B": ";", "%3D": "=",
    }
    for escaped, reserved := range replacements {
        encoded = strings.ReplaceAll(encoded, escaped, reserved)
    }
    return encoded
}



func stringSliceToInterface(values []string) []interface{} {
    result := make([]interface{}, 0, len(values))
    for _, value := range values {
        result = append(result, value)
    }
    return result
}

func intSliceToInterface(values []int) []interface{} {
    result := make([]interface{}, 0, len(values))
    for _, value := range values {
        result = append(result, value)
    }
    return result
}

func stringMapToInterface(values map[string]string) map[string]interface{} {
    result := make(map[string]interface{}, len(values))
    for key, value := range values {
        result[key] = value
    }
    return result
}

func intMapToInterface(values map[string]int) map[string]interface{} {
    result := make(map[string]interface{}, len(values))
    for key, value := range values {
        result[key] = value
    }
    return result
}
