package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ToolApi struct {
    client *sdkhttp.Client
}

func NewToolApi(client *sdkhttp.Client) *ToolApi {
    return &ToolApi{client: client}
}

// Fetch a web page
func (a *ToolApi) CreateFetch(body sdktypes.OpenAiDeepSeekWebFetchRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/tools/fetch"), body, nil, nil, "application/json", false, false)
}

// Search the web
func (a *ToolApi) Search(body sdktypes.OpenAiDeepSeekWebSearchRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/tools/search"), body, nil, nil, "application/json", false, false)
}
