package api

import (
    "fmt"
    "net/url"
    "strings"
    sdktypes "github.com/sdkwork/cloudrouter-backend-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-backend-sdk/http"
)

type McpApi struct {
    client *sdkhttp.Client
}

func NewMcpApi(client *sdkhttp.Client) *McpApi {
    return &McpApi{client: client}
}

// List admin categories
func (a *McpApi) CategoriesList() (sdktypes.CategoriesListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/mcp/categories"), nil, nil)
    if err != nil {
        var zero sdktypes.CategoriesListResult
        return zero, err
    }
    return decodeResult[sdktypes.CategoriesListResult](raw)
}

// Upsert admin category
func (a *McpApi) CategoriesCreate() (sdktypes.CategoriesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/mcp/categories"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.CategoriesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.CategoriesCreateResult](raw)
}

// List admin invocations
func (a *McpApi) InvocationsList() (sdktypes.InvocationsListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/mcp/invocations"), nil, nil)
    if err != nil {
        var zero sdktypes.InvocationsListResult
        return zero, err
    }
    return decodeResult[sdktypes.InvocationsListResult](raw)
}

// Append admin invocation
func (a *McpApi) InvocationsCreate() (sdktypes.InvocationsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/mcp/invocations"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.InvocationsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.InvocationsCreateResult](raw)
}

// List admin servers
func (a *McpApi) ServersList() (sdktypes.ServersListResult, error) {
    raw, err := a.client.Get(BackendApiPath("/mcp/servers"), nil, nil)
    if err != nil {
        var zero sdktypes.ServersListResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersListResult](raw)
}

// Create admin server
func (a *McpApi) ServersCreate() (sdktypes.ServersCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath("/mcp/servers"), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.ServersCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersCreateResult](raw)
}

// List admin connectors
func (a *McpApi) ServersConnectorsList(serverId string) (sdktypes.ServersConnectorsListResult, error) {
    raw, err := a.client.Get(BackendApiPath(fmt.Sprintf("/mcp/servers/%s/connectors", SerializePathParameter(serverId, PathParameterSpec{Name: "serverId", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero sdktypes.ServersConnectorsListResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersConnectorsListResult](raw)
}

// Upsert admin connector
func (a *McpApi) ServersConnectorsCreate(serverId string) (sdktypes.ServersConnectorsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/mcp/servers/%s/connectors", SerializePathParameter(serverId, PathParameterSpec{Name: "serverId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.ServersConnectorsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersConnectorsCreateResult](raw)
}

// Delete admin connector
func (a *McpApi) ServersConnectorsDelete(serverId string, connectorKey string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/mcp/servers/%s/connectors/%s", SerializePathParameter(serverId, PathParameterSpec{Name: "serverId", Style: "simple", Explode: false}), SerializePathParameter(connectorKey, PathParameterSpec{Name: "connectorKey", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Upsert admin prompt
func (a *McpApi) ServersPromptsCreate(serverId string) (sdktypes.ServersPromptsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/mcp/servers/%s/prompts", SerializePathParameter(serverId, PathParameterSpec{Name: "serverId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.ServersPromptsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersPromptsCreateResult](raw)
}

// Upsert admin resource
func (a *McpApi) ServersResourcesCreate(serverId string) (sdktypes.ServersResourcesCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/mcp/servers/%s/resources", SerializePathParameter(serverId, PathParameterSpec{Name: "serverId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.ServersResourcesCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersResourcesCreateResult](raw)
}

// Upsert admin tool
func (a *McpApi) ServersToolsCreate(serverId string) (sdktypes.ServersToolsCreateResult, error) {
    raw, err := a.client.Post(BackendApiPath(fmt.Sprintf("/mcp/servers/%s/tools", SerializePathParameter(serverId, PathParameterSpec{Name: "serverId", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.ServersToolsCreateResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersToolsCreateResult](raw)
}

// Delete admin server
func (a *McpApi) ServersDelete(serverKey string) (struct{}, error) {
    raw, err := a.client.Delete(BackendApiPath(fmt.Sprintf("/mcp/servers/%s", SerializePathParameter(serverKey, PathParameterSpec{Name: "serverKey", Style: "simple", Explode: false}))), nil, nil)
    if err != nil {
        var zero struct{}
        return zero, err
    }
    return decodeResult[struct{}](raw)
}

// Update admin server
func (a *McpApi) ServersUpdate(serverKey string) (sdktypes.ServersUpdateResult, error) {
    raw, err := a.client.Put(BackendApiPath(fmt.Sprintf("/mcp/servers/%s", SerializePathParameter(serverKey, PathParameterSpec{Name: "serverKey", Style: "simple", Explode: false}))), nil, nil, nil, "")
    if err != nil {
        var zero sdktypes.ServersUpdateResult
        return zero, err
    }
    return decodeResult[sdktypes.ServersUpdateResult](raw)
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
