package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type CompletionApi struct {
    client *sdkhttp.Client
}

func NewCompletionApi(client *sdkhttp.Client) *CompletionApi {
    return &CompletionApi{client: client}
}

// Create completion
func (a *CompletionApi) Create(body sdktypes.OpenAiCompletionCreateRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/completions"), body, nil, nil, "application/json", false, false)
}
