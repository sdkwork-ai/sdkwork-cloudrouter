package api

import (
    "encoding/json"
    "fmt"
    "net/url"
    "strings"
    sdktypes "github.com/sdkwork/cloudrouter-backend-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-backend-sdk/http"
)

type PricingApi struct {
    client *sdkhttp.Client
}

func NewPricingApi(client *sdkhttp.Client) *PricingApi {
    return &PricingApi{client: client}
}

// List pricing default regions
func (a *PricingApi) DefaultRegionsList(q *string, page *int, pageSize *int) (sdktypes.DefaultRegionsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/default_regions"), query), nil, nil)
    if err != nil {
        var zero sdktypes.DefaultRegionsListResult
        return zero, err
    }
    return decodeResult[sdktypes.DefaultRegionsListResult](raw)
}

// Create pricing default region
func (a *PricingApi) DefaultRegionsCreate(body sdktypes.PricingDefaultRegionCreateRequest) (sdktypes.DefaultRegionsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/pricing/default_regions"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.DefaultRegionsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.DefaultRegionsCreateResult](raw)
}

// Delete pricing default region
func (a *PricingApi) DefaultRegionsDelete(defaultRegionId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/pricing/default_regions/%s", SerializePathParameter(defaultRegionId, PathParameterSpec{Name: "defaultRegionId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update pricing default region
func (a *PricingApi) DefaultRegionsUpdate(defaultRegionId string, body sdktypes.PricingDefaultRegionCreateRequest) (sdktypes.DefaultRegionsUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/pricing/default_regions/%s", SerializePathParameter(defaultRegionId, PathParameterSpec{Name: "defaultRegionId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.DefaultRegionsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.DefaultRegionsUpdateResult](raw)
}

// List admin official pricing products
func (a *PricingApi) OfficialProductsList(category *string, q *string, vendorCodes []string, regionCode *string, page *int, pageSize *int) (sdktypes.OfficialProductsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "category", Value: func() interface{} { if category == nil { return nil }; return *category }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "vendor_codes", Value: func() interface{} { if vendorCodes == nil { return nil }; return *vendorCodes }(), Style: "form", Explode: false, AllowReserved: false},
        {Name: "region_code", Value: func() interface{} { if regionCode == nil { return nil }; return *regionCode }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/official_products"), query), nil, nil)
    if err != nil {
        var zero sdktypes.OfficialProductsListResult
        return zero, err
    }
    return decodeResult[sdktypes.OfficialProductsListResult](raw)
}

// List admin official pricing rates
func (a *PricingApi) OfficialRatesList(category *string, q *string, vendorCode *string, regionCode *string, meterCode *string, currencyCode *string, page *int, pageSize *int) (sdktypes.OfficialRatesListResult, error) {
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
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/official_rates"), query), nil, nil)
    if err != nil {
        var zero sdktypes.OfficialRatesListResult
        return zero, err
    }
    return decodeResult[sdktypes.OfficialRatesListResult](raw)
}

// Refresh admin official pricing rates
func (a *PricingApi) OfficialRatesRefresh() (sdktypes.OfficialRatesRefreshResult, error) {
    raw, err := a.client.Post(BackendApiPath("/pricing/official_refresh"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.OfficialRatesRefreshResult
        return zero, err
    }
    return decodeResult[sdktypes.OfficialRatesRefreshResult](raw)
}

// List pricing plans
func (a *PricingApi) PlansList(q *string, basePriceSide *string, status *string, page *int, pageSize *int) (sdktypes.PlansListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "base_price_side", Value: func() interface{} { if basePriceSide == nil { return nil }; return *basePriceSide }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "status", Value: func() interface{} { if status == nil { return nil }; return *status }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/plans"), query), nil, nil)
    if err != nil {
        var zero sdktypes.PlansListResult
        return zero, err
    }
    return decodeResult[sdktypes.PlansListResult](raw)
}

// Create pricing plan
func (a *PricingApi) PlansCreate(body sdktypes.PricingPlanCreateRequest) (sdktypes.PlansCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/pricing/plans"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.PlansCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.PlansCreateResult](raw)
}

// List pricing plan
func (a *PricingApi) PlansRetrieve(planId string) (sdktypes.PlansRetrieveResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/pricing/plans/%s", SerializePathParameter(planId, PathParameterSpec{Name: "planId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.PlansRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.PlansRetrieveResult](raw)
}

// Update pricing plan
func (a *PricingApi) PlansUpdate(planId string, body sdktypes.PricingPlanUpdateRequest) (sdktypes.PlansUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/pricing/plans/%s", SerializePathParameter(planId, PathParameterSpec{Name: "planId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.PlansUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.PlansUpdateResult](raw)
}

// Resolve price setting
func (a *PricingApi) PriceSettingsRetrieve(officialRateCode string, regionCode *string, pricingPlanId *string, occurredAt *string) (sdktypes.PriceSettingsRetrieveResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "official_rate_code", Value: officialRateCode, Style: "form", Explode: true, AllowReserved: false},
        {Name: "region_code", Value: func() interface{} { if regionCode == nil { return nil }; return *regionCode }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "pricing_plan_id", Value: func() interface{} { if pricingPlanId == nil { return nil }; return *pricingPlanId }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "occurred_at", Value: func() interface{} { if occurredAt == nil { return nil }; return *occurredAt }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/price_settings/resolve"), query), nil, nil)
    if err != nil {
        var zero sdktypes.PriceSettingsRetrieveResult
        return zero, err
    }
    return decodeResult[sdktypes.PriceSettingsRetrieveResult](raw)
}

// Upsert price setting
func (a *PricingApi) PriceSettingsUpsert(body sdktypes.PriceSettingUpsertRequest) (sdktypes.PriceSettingsUpsertResult, error) {
    raw, err := a.client.Post(BackendApiPath("/pricing/price_settings/upsert"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.PriceSettingsUpsertResult
        return zero, err
    }
    return decodeResult[sdktypes.PriceSettingsUpsertResult](raw)
}

// List pricing rate cards
func (a *PricingApi) RateCardsList(subjectType *string, pricingPlanId *string, status *string, page *int, pageSize *int) (sdktypes.RateCardsListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "subject_type", Value: func() interface{} { if subjectType == nil { return nil }; return *subjectType }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "pricing_plan_id", Value: func() interface{} { if pricingPlanId == nil { return nil }; return *pricingPlanId }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "status", Value: func() interface{} { if status == nil { return nil }; return *status }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/rate_cards"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RateCardsListResult
        return zero, err
    }
    return decodeResult[sdktypes.RateCardsListResult](raw)
}

// Create pricing rate card
func (a *PricingApi) RateCardsCreate(body sdktypes.RateCardCreateRequest) (sdktypes.RateCardsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/pricing/rate_cards"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.RateCardsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.RateCardsCreateResult](raw)
}

// Delete pricing rate card
func (a *PricingApi) RateCardsDelete(rateCardId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/pricing/rate_cards/%s", SerializePathParameter(rateCardId, PathParameterSpec{Name: "rateCardId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update pricing rate card
func (a *PricingApi) RateCardsUpdate(rateCardId string, body sdktypes.RateCardUpdateRequest) (sdktypes.RateCardsUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/pricing/rate_cards/%s", SerializePathParameter(rateCardId, PathParameterSpec{Name: "rateCardId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.RateCardsUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.RateCardsUpdateResult](raw)
}

// List pricing rules
func (a *PricingApi) RulesList(q *string, pricingPlanId *string, status *string, page *int, pageSize *int) (sdktypes.RulesListResult, error) {
    query := BuildQueryString([]QueryParameterSpec{
        {Name: "q", Value: func() interface{} { if q == nil { return nil }; return *q }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "pricing_plan_id", Value: func() interface{} { if pricingPlanId == nil { return nil }; return *pricingPlanId }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "status", Value: func() interface{} { if status == nil { return nil }; return *status }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page", Value: func() interface{} { if page == nil { return nil }; return *page }(), Style: "form", Explode: true, AllowReserved: false},
        {Name: "page_size", Value: func() interface{} { if pageSize == nil { return nil }; return *pageSize }(), Style: "form", Explode: true, AllowReserved: false},
    })
    raw, err := a.client.Get(AppendQueryString(BackendApiPath("/pricing/rules"), query), nil, nil)
    if err != nil {
        var zero sdktypes.RulesListResult
        return zero, err
    }
    return decodeResult[sdktypes.RulesListResult](raw)
}

// Create pricing rule
func (a *PricingApi) RulesCreate(body sdktypes.PricingRuleCreateRequest) (sdktypes.RulesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/pricing/rules"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.RulesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.RulesCreateResult](raw)
}

// Delete pricing rule
func (a *PricingApi) RulesDelete(ruleId string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/pricing/rules/%s", SerializePathParameter(ruleId, PathParameterSpec{Name: "ruleId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update pricing rule
func (a *PricingApi) RulesUpdate(ruleId string, body sdktypes.PricingRuleUpdateRequest) (sdktypes.RulesUpdateResult, error) {
    raw, err := a.client.Patch(BackendApiPath(fmt.Sprintf("/pricing/rules/%s", SerializePathParameter(ruleId, PathParameterSpec{Name: "ruleId", Style: "simple", Explode: false}))), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.RulesUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.RulesUpdateResult](raw)
}

type PathParameterSpec struct {
    Name    string
    Style   string
    Explode bool
}

func SerializePathParameter(value interface{}, spec PathParameterSpec) string {
    if value == nil {
        return ""
    }
    style := spec.Style
    if style == "" {
        style = "simple"
    }

    switch typed := value.(type) {
    case []string:
        return SerializePathArray(spec.Name, stringSliceToInterface(typed), style, spec.Explode)
    case []int:
        return SerializePathArray(spec.Name, intSliceToInterface(typed), style, spec.Explode)
    case []interface{}:
        return SerializePathArray(spec.Name, typed, style, spec.Explode)
    case map[string]string:
        return SerializePathObject(spec.Name, stringMapToInterface(typed), style, spec.Explode)
    case map[string]int:
        return SerializePathObject(spec.Name, intMapToInterface(typed), style, spec.Explode)
    case map[string]interface{}:
        return SerializePathObject(spec.Name, typed, style, spec.Explode)
    default:
        return PathPrefix(spec.Name, style) + url.PathEscape(fmt.Sprint(value))
    }
}

func SerializePathArray(name string, values []interface{}, style string, explode bool) string {
    serialized := make([]string, 0, len(values))
    for _, item := range values {
        if item != nil {
            serialized = append(serialized, url.PathEscape(fmt.Sprint(item)))
        }
    }
    if len(serialized) == 0 {
        return PathPrefix(name, style)
    }
    if style == "matrix" {
        if explode {
            parts := make([]string, 0, len(serialized))
            for _, item := range serialized {
                parts = append(parts, ";"+name+"="+item)
            }
            return strings.Join(parts, "")
        }
        return ";" + name + "=" + strings.Join(serialized, ",")
    }
    separator := ","
    if explode {
        separator = "."
    }
    return PathPrefix(name, style) + strings.Join(serialized, separator)
}

func SerializePathObject(name string, values map[string]interface{}, style string, explode bool) string {
    entries := make([]string, 0, len(values)*2)
    exploded := make([]string, 0, len(values))
    for key, value := range values {
        if value == nil {
            continue
        }
        escapedKey := url.PathEscape(key)
        escapedValue := url.PathEscape(fmt.Sprint(value))
        if explode {
            if style == "matrix" {
                exploded = append(exploded, ";"+escapedKey+"="+escapedValue)
            } else {
                exploded = append(exploded, escapedKey+"="+escapedValue)
            }
        } else {
            entries = append(entries, escapedKey, escapedValue)
        }
    }
    if style == "matrix" {
        if explode {
            return strings.Join(exploded, "")
        }
        return ";" + name + "=" + strings.Join(entries, ",")
    }
    if explode {
        separator := ","
        if style == "label" {
            separator = "."
        }
        return PathPrefix(name, style) + strings.Join(exploded, separator)
    }
    return PathPrefix(name, style) + strings.Join(entries, ",")
}

func PathPrefix(name string, style string) string {
    if style == "label" {
        return "."
    }
    if style == "matrix" {
        return ";" + name
    }
    return ""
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
