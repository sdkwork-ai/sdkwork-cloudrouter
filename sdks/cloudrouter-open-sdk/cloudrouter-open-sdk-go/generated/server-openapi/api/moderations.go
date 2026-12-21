package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type ModerationsApi struct {
    client *sdkhttp.Client
}

func NewModerationsApi(client *sdkhttp.Client) *ModerationsApi {
    return &ModerationsApi{client: client}
}

// Create moderation
func (a *ModerationsApi) Create(body sdktypes.OpenAiModerationCreateRequest) ([]byte, error) {
    return a.client.RequestBytes("POST", AiApiPath("/moderations"), body, nil, nil, "application/json", false, false)
}
