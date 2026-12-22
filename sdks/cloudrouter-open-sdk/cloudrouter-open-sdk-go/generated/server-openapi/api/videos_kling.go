package api

import (
    sdktypes "github.com/sdkwork/cloudrouter-open-sdk/types"
    sdkhttp "github.com/sdkwork/cloudrouter-open-sdk/http"
)

type VideosKlingApi struct {
    client *sdkhttp.Client
}

func NewVideosKlingApi(client *sdkhttp.Client) *VideosKlingApi {
    return &VideosKlingApi{client: client}
}

// Kling create motion control video
func (a *VideosKlingApi) CreateKling(body sdktypes.KlingMotionControlRequest) (sdktypes.KlingVideoGenerationTask, error) {
    raw, err := a.client.Post("/motion-control/kling-2.6", body, nil, nil, "application/json")
    if err != nil {
        var zero sdktypes.KlingVideoGenerationTask
        return zero, err
    }
    return decodeResult[sdktypes.KlingVideoGenerationTask](raw)
}
