package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type VideoGenerationApi struct {
    client *sdkhttp.Client
}

func NewVideoGenerationApi(client *sdkhttp.Client) *VideoGenerationApi {
    return &VideoGenerationApi{client: client}
}

// MiniMax video generation
func (a *VideoGenerationApi) CreateVideoGeneration(body sdktypes.MinimaxVideoGenerationRequest) (sdktypes.MinimaxVideoGenerationTask, error) {
    raw, err := a.client.Post(AiApiPath("/video_generation"), body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.MinimaxVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.MinimaxVideoGenerationTask](raw)
}
